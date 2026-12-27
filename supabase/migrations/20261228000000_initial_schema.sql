-- Private-by-default research data. Only the server's service role can write it.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  status text not null default 'draft' check (status in ('draft','active','closed','completed')),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  draw_at timestamptz not null,
  closed_at timestamptz,
  reward integer not null check (reward > 0),
  terms_version text not null,
  rules_reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  check (opens_at < closes_at and closes_at <= draw_at)
);

create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id),
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  category text check (category is null or char_length(category) <= 60),
  terms_version text not null,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  unique (id, campaign_id)
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id),
  response_id uuid unique not null,
  email text,
  token_hash text unique,
  token_expires_at timestamptz,
  last_send_at timestamptz,
  verified_at timestamptz,
  unique (campaign_id, email),
  unique (id, campaign_id),
  foreign key (response_id, campaign_id) references public.survey_responses(id, campaign_id) on delete cascade
);

create table public.prize_entries (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id),
  participant_id uuid unique not null,
  created_at timestamptz not null default now(),
  unique (id, campaign_id),
  foreign key (participant_id, campaign_id) references public.participants(id, campaign_id)
);

create table public.lucky_draws (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid unique not null references public.campaigns(id),
  entry_id uuid not null,
  eligible_count integer not null check (eligible_count > 0),
  snapshot_hash text not null,
  drawn_at timestamptz not null default now(),
  awarded_at timestamptz,
  foreign key (entry_id, campaign_id) references public.prize_entries(id, campaign_id)
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Counts every requested message (including retries) toward a conservative daily cap.
create table public.email_send_events (
  id bigint generated always as identity primary key,
  participant_id uuid not null references public.participants(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index responses_campaign_verified on public.survey_responses(campaign_id, verified_at);
create index entries_campaign on public.prize_entries(campaign_id);
create index email_send_events_date on public.email_send_events(created_at);

alter table public.campaigns enable row level security;
alter table public.survey_responses enable row level security;
alter table public.participants enable row level security;
alter table public.prize_entries enable row level security;
alter table public.lucky_draws enable row level security;
alter table public.admins enable row level security;
alter table public.email_send_events enable row level security;
revoke all on public.campaigns, public.survey_responses, public.participants, public.prize_entries,
  public.lucky_draws, public.admins, public.email_send_events from anon, authenticated, public;
grant select, insert, update, delete on public.campaigns, public.survey_responses, public.participants,
  public.prize_entries, public.lucky_draws, public.admins, public.email_send_events to service_role;
grant usage, select on sequence public.email_send_events_id_seq to service_role;

-- Transactionally create or refresh one unverified response per campaign/email.
-- Use a campaign row lock so verification, closure, and drawing cannot race.
create or replace function public.create_pending_response(
  p_campaign uuid, p_email text, p_answers jsonb, p_terms text, p_token_hash text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c public.campaigns%rowtype;
  participant public.participants%rowtype;
  response_id uuid;
  participant_id uuid;
  now_at timestamptz := clock_timestamp();
begin
  select * into c from public.campaigns where id = p_campaign for update;
  now_at := clock_timestamp();
  if not found or c.status <> 'active' or now_at < c.opens_at or now_at >= c.closes_at then
    raise exception 'Survey is not accepting submissions' using errcode = 'P0001';
  end if;
  if c.terms_version <> p_terms then
    raise exception 'Rules changed; reload the survey' using errcode = 'P0001';
  end if;

  select * into participant from public.participants
    where campaign_id = p_campaign and email = p_email for update;
  if found and (participant.verified_at is not null or participant.last_send_at > now_at - interval '60 seconds') then
    return jsonb_build_object('send', false);
  end if;

  -- One campaign can issue at most 250 verification send attempts per UTC day.
  -- This shared singleton lock also guards the cap across future campaigns.
  perform pg_advisory_xact_lock(814523);
  if (select count(*) from public.email_send_events
      where created_at >= date_trunc('day', now_at at time zone 'UTC') at time zone 'UTC') >= 250 then
    raise exception 'Daily verification capacity reached; try again tomorrow' using errcode = 'P0001';
  end if;

  if participant.id is null then
    insert into public.survey_responses(campaign_id, answers, terms_version)
      values(p_campaign, p_answers, p_terms) returning id into response_id;
    insert into public.participants(campaign_id, response_id, email, token_hash, token_expires_at, last_send_at)
      values(p_campaign, response_id, p_email, p_token_hash, least(c.closes_at, now_at + interval '1 hour'), now_at)
      returning id into participant_id;
  else
    participant_id := participant.id;
    update public.survey_responses set answers = p_answers, terms_version = p_terms
      where id = participant.response_id and verified_at is null;
    update public.participants set token_hash = p_token_hash,
      token_expires_at = least(c.closes_at, now_at + interval '1 hour'), last_send_at = now_at
      where id = participant.id;
  end if;
  insert into public.email_send_events(participant_id) values(participant_id);
  return jsonb_build_object('send', true, 'participantId', participant_id);
end;
$$;

-- Verifies once and inserts the corresponding prize entry in the same transaction.
create or replace function public.verify_response(p_token_hash text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  participant public.participants%rowtype;
  c public.campaigns%rowtype;
  now_at timestamptz := clock_timestamp();
begin
  select * into participant from public.participants where token_hash = p_token_hash;
  if not found then raise exception 'Invalid or expired verification link' using errcode = 'P0001'; end if;
  select * into c from public.campaigns where id = participant.campaign_id for update;
  select * into participant from public.participants where token_hash = p_token_hash for update;
  if not found then raise exception 'Invalid or expired verification link' using errcode = 'P0001'; end if;
  now_at := clock_timestamp();
  if participant.verified_at is not null then return jsonb_build_object('verified', true); end if;
  if participant.token_expires_at is null or now_at >= participant.token_expires_at or
     c.status <> 'active' or now_at < c.opens_at or now_at >= c.closes_at then
    raise exception 'Verification expired or the campaign has closed' using errcode = 'P0001';
  end if;
  update public.participants set verified_at = now_at where id = participant.id;
  update public.survey_responses set verified_at = now_at where id = participant.response_id;
  insert into public.prize_entries(campaign_id, participant_id)
    values(participant.campaign_id, participant.id);
  return jsonb_build_object('verified', true);
end;
$$;

-- One draw, immutable winner. Rejection sampling avoids modulo bias.
create or replace function public.run_lucky_draw(p_campaign uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  c public.campaigns%rowtype;
  entries uuid[];
  n bigint;
  random_bytes bytea;
  sample bigint;
  cutoff bigint;
  chosen uuid;
  draw_id uuid;
  snapshot text;
begin
  select * into c from public.campaigns where id = p_campaign for update;
  if not found or c.status not in ('active','closed') or
     (c.status = 'active' and clock_timestamp() < c.closes_at) or clock_timestamp() < c.draw_at then
    raise exception 'The draw is not available yet' using errcode = 'P0001';
  end if;
  if exists(select 1 from public.lucky_draws where campaign_id = p_campaign) then
    raise exception 'A draw has already been recorded' using errcode = 'P0001';
  end if;
  select array_agg(id order by id) into entries from public.prize_entries where campaign_id = p_campaign;
  n := coalesce(cardinality(entries), 0);
  if n = 0 then raise exception 'There are no eligible entries' using errcode = 'P0001'; end if;
  cutoff := 4294967296::bigint - (4294967296::bigint % n);
  loop
    random_bytes := extensions.gen_random_bytes(4);
    sample := get_byte(random_bytes, 0)::bigint * 16777216 +
      get_byte(random_bytes, 1)::bigint * 65536 + get_byte(random_bytes, 2)::bigint * 256 +
      get_byte(random_bytes, 3)::bigint;
    exit when sample < cutoff;
  end loop;
  chosen := entries[(sample % n + 1)::integer];
  snapshot := encode(extensions.digest(array_to_string(entries, ','), 'sha256'), 'hex');
  insert into public.lucky_draws(campaign_id, entry_id, eligible_count, snapshot_hash)
    values(p_campaign, chosen, n::integer, snapshot) returning id into draw_id;
  update public.campaigns set status = 'completed', closed_at = coalesce(closed_at, closes_at) where id = p_campaign;
  return draw_id;
end;
$$;

-- State changes are also serialized with the same campaign lock.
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
    update public.campaigns set opens_at=p_opens, closes_at=p_closes, draw_at=p_draw where id=p_campaign;
  elsif p_action = 'open' and c.status = 'draft' then
    if not c.rules_reviewed then raise exception 'Finalize and review campaign rules before opening' using errcode = 'P0001'; end if;
    if c.closes_at <= clock_timestamp() then raise exception 'The schedule has already expired' using errcode = 'P0001'; end if;
    update public.campaigns set status='active' where id=p_campaign;
  elsif p_action = 'close' and c.status = 'active' then
    update public.campaigns set status='closed', closed_at=least(clock_timestamp(), c.closes_at) where id=p_campaign;
  else
    raise exception 'Invalid campaign state transition' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.create_pending_response(uuid,text,jsonb,text,text),
  public.verify_response(text), public.run_lucky_draw(uuid),
  public.manage_campaign(uuid,text,timestamptz,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function public.create_pending_response(uuid,text,jsonb,text,text),
  public.verify_response(text), public.run_lucky_draw(uuid),
  public.manage_campaign(uuid,text,timestamptz,timestamptz,timestamptz) to service_role;

-- Draft only: organizer must review legal/guardian requirements and set actual schedule.
insert into public.campaigns(slug,title,opens_at,closes_at,draw_at,reward,terms_version)
values('student-voice','Student Voice: Pakistan', now() + interval '1 day',
  now() + interval '8 days', now() + interval '9 days', 1000, 'v1-draft');
