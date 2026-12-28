-- Additive migration: keep the existing campaign, accounts, and responses.
alter table public.campaigns
  add column legal_documents jsonb,
  add column rules_reviewed_at timestamptz,
  add column rules_reviewed_by uuid references auth.users(id) on delete set null;

-- A legacy draft flag alone did not capture the actual published documents.
update public.campaigns set rules_reviewed = false, terms_version = 'v1-draft'
where status = 'draft' and legal_documents is null;

-- Only an authorized confirmed owner, through the trusted Edge Function, may
-- approve finalized documents. The campaign row lock serializes approval and publication.
create or replace function public.review_campaign_rules(
  p_campaign uuid, p_user_id uuid, p_documents jsonb
) returns void language plpgsql security definer set search_path = ''
as $$
declare c public.campaigns%rowtype; k text; content text;
begin
  select * into c from public.campaigns where id = p_campaign for update;
  if not found then raise exception 'Campaign not found' using errcode = 'P0001'; end if;
  if c.status <> 'draft' then raise exception 'Only draft campaigns can change rules' using errcode = 'P0001'; end if;
  if not exists (
    select 1 from public.admins a join auth.users u on u.id = a.user_id
    where a.user_id = p_user_id and u.email_confirmed_at is not null
  ) then raise exception 'Unauthorized rule review' using errcode = 'P0001'; end if;
  if p_documents is null or jsonb_typeof(p_documents) <> 'object' then
    raise exception 'Complete all four final policy texts' using errcode = 'P0001';
  end if;
  foreach k in array array['privacyEn', 'privacyUr', 'rulesEn', 'rulesUr'] loop
    content := p_documents ->> k;
    if jsonb_typeof(p_documents -> k) is distinct from 'string'
      or char_length(btrim(content)) not between 40 and 4000
      or strpos(content, '[') > 0 or strpos(content, ']') > 0 then
      raise exception 'Complete all four final policy texts' using errcode = 'P0001';
    end if;
  end loop;
  -- Whitelist keys: never expose extra values submitted by a privileged client.
  update public.campaigns set
    legal_documents = jsonb_build_object(
      'privacyEn', p_documents ->> 'privacyEn', 'privacyUr', p_documents ->> 'privacyUr',
      'rulesEn', p_documents ->> 'rulesEn', 'rulesUr', p_documents ->> 'rulesUr'),
    rules_reviewed = true, rules_reviewed_at = clock_timestamp(), rules_reviewed_by = p_user_id,
    terms_version = 'v1-' || gen_random_uuid()::text
  where id = p_campaign;
end;
$$;
revoke execute on function public.review_campaign_rules(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.review_campaign_rules(uuid,uuid,jsonb) to service_role;

-- Preserve the state machine and its existing RPC signature; require persisted
-- review evidence for new publications. Existing published records are not changed.
create or replace function public.manage_campaign(p_campaign uuid, p_action text, p_opens timestamptz default null,
    p_closes timestamptz default null, p_draw timestamptz default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare c public.campaigns%rowtype;
begin
  select * into c from public.campaigns where id = p_campaign for update;
  if not found then raise exception 'Campaign not found' using errcode = 'P0001'; end if;
  if p_action = 'configure' and c.status = 'draft' then
    if p_opens is null or p_closes is null or p_draw is null or not (p_opens < p_closes and p_closes <= p_draw)
      then raise exception 'Invalid schedule' using errcode = 'P0001'; end if;
    if p_closes <= clock_timestamp() then raise exception 'The schedule has already expired' using errcode = 'P0001'; end if;
    update public.campaigns set opens_at=p_opens, closes_at=p_closes, draw_at=p_draw where id=p_campaign;
  elsif p_action = 'open' and c.status = 'draft' then
    if not c.rules_reviewed or c.legal_documents is null or c.rules_reviewed_at is null or c.rules_reviewed_by is null then
      raise exception 'Finalize and review campaign rules before opening' using errcode = 'P0001';
    end if;
    if c.closes_at <= clock_timestamp() then raise exception 'The schedule has already expired' using errcode = 'P0001'; end if;
    update public.campaigns set status='active' where id=p_campaign;
  elsif p_action = 'close' and c.status = 'active' then
    update public.campaigns set status='closed', closed_at=least(clock_timestamp(), c.closes_at) where id=p_campaign;
  else
    raise exception 'Invalid campaign state transition' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.manage_campaign(uuid,text,timestamptz,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function public.manage_campaign(uuid,text,timestamptz,timestamptz,timestamptz) to service_role;
