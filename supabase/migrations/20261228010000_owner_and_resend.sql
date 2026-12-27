-- Only the service-role bootstrap operation may establish the first owner.
-- This migration also gives pending participants a safe verification resend path.
create or replace function public.grant_initial_admin(p_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(814524);
  if not exists (select 1 from auth.users where id = p_user_id and email_confirmed_at is not null) then
    raise exception 'A confirmed Auth user is required' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.admins where user_id = p_user_id) then return; end if;
  if exists (select 1 from public.admins) then
    raise exception 'An administrator already exists' using errcode = 'P0001';
  end if;
  insert into public.admins(user_id) values (p_user_id);
end;
$$;

create or replace function public.resend_verification(
  p_campaign uuid, p_email text, p_token_hash text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  c public.campaigns%rowtype;
  participant public.participants%rowtype;
  now_at timestamptz;
begin
  select * into c from public.campaigns where id = p_campaign for update;
  now_at := clock_timestamp();
  if not found or c.status <> 'active' or now_at < c.opens_at or now_at >= c.closes_at then
    raise exception 'Survey is not accepting submissions' using errcode = 'P0001';
  end if;
  select * into participant from public.participants
    where campaign_id = p_campaign and email = p_email for update;
  -- Do not reveal whether an address has submitted, already verified, or is throttled.
  if not found or participant.verified_at is not null or
     participant.last_send_at > now_at - interval '60 seconds' then
    return jsonb_build_object('send', false);
  end if;
  perform pg_advisory_xact_lock(814523);
  if (select count(*) from public.email_send_events
      where created_at >= date_trunc('day', now_at at time zone 'UTC') at time zone 'UTC') >= 250 then
    raise exception 'Daily verification capacity reached; try again tomorrow' using errcode = 'P0001';
  end if;
  update public.participants set token_hash = p_token_hash,
    token_expires_at = least(c.closes_at, now_at + interval '1 hour'), last_send_at = now_at
    where id = participant.id;
  insert into public.email_send_events(participant_id) values(participant.id);
  return jsonb_build_object('send', true, 'participantId', participant.id);
end;
$$;

-- Neither RPC is available to the public or to an ordinary logged-in user.
revoke execute on function public.grant_initial_admin(uuid),
  public.resend_verification(uuid,text,text) from public, anon, authenticated;
grant execute on function public.grant_initial_admin(uuid),
  public.resend_verification(uuid,text,text) to service_role;
