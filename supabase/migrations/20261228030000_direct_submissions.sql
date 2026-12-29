-- Accept survey answers immediately; email is contact information, not identity proof.
-- Keep previously published rules, existing accounts, responses and draw records intact.
alter table public.survey_responses add column accepted_at timestamptz;
update public.survey_responses set accepted_at = verified_at where verified_at is not null;
create index responses_campaign_accepted on public.survey_responses(campaign_id, accepted_at);

alter table public.campaigns add column submission_mode text not null default 'email_verified'
  check (submission_mode in ('email_verified', 'direct'));
-- Drafts need fresh approval because the eligibility and privacy terms have changed.
update public.campaigns set submission_mode = 'direct', rules_reviewed = false,
  rules_reviewed_at = null, rules_reviewed_by = null, terms_version = 'v2-direct-draft'
where status = 'draft';
alter table public.campaigns alter column submission_mode set default 'direct';

-- One atomic write: response, private contact and prize entry. Serialize with
-- closure and the draw. A duplicate is a no-op, not a public email lookup.
create function public.submit_survey_response(
  p_campaign uuid, p_email text, p_answers jsonb, p_terms text
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  c public.campaigns%rowtype;
  normalized_email text := lower(btrim(p_email));
  accepted_time timestamptz;
  new_response_id uuid;
  new_participant_id uuid;
begin
  select * into c from public.campaigns where id = p_campaign for update;
  accepted_time := clock_timestamp();
  if not found or c.status <> 'active' or c.submission_mode <> 'direct'
      or accepted_time < c.opens_at or accepted_time >= c.closes_at then
    raise exception 'Survey is not accepting submissions' using errcode = 'P0001';
  end if;
  if not c.rules_reviewed or p_terms is distinct from c.terms_version then
    raise exception 'Rules changed; reload the survey' using errcode = 'P0001';
  end if;
  -- The Edge Function validates the full questionnaire before calling this RPC.
  if normalized_email is null or char_length(normalized_email) > 254
      or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'Invalid submission' using errcode = 'P0001';
  end if;
  if exists(select 1 from public.participants where campaign_id = p_campaign and email = normalized_email) then
    return;
  end if;

  insert into public.survey_responses(campaign_id, answers, terms_version, accepted_at)
    values(p_campaign, p_answers - 'email' - 'acceptedRules', p_terms, accepted_time)
    returning id into new_response_id;
  insert into public.participants(campaign_id, response_id, email)
    values(p_campaign, new_response_id, normalized_email) returning id into new_participant_id;
  insert into public.prize_entries(campaign_id, participant_id)
    values(p_campaign, new_participant_id);
end;
$$;
revoke execute on function public.submit_survey_response(uuid,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.submit_survey_response(uuid,text,jsonb,text) to service_role;

-- Retire the old two-step workflow. Keep its columns for historical records;
-- do not mark any unverified mailbox as verified, or turn pending entries into winners.
revoke execute on function public.create_pending_response(uuid,text,jsonb,text,text),
  public.verify_response(text), public.resend_verification(uuid,text,text) from public, anon, authenticated, service_role;
