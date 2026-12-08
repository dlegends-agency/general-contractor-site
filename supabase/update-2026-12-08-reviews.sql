-- Automatic Google review requests and customer follow-up campaigns, by email and text message.
-- The customers are the ones already on the business's projects (client name, email, phone): there is no second contact list.
-- Run AFTER schema-projects.sql, schema-opportunities.sql and update-2026-11-30-campaign.sql. Supabase: SQL Editor > New query > paste > Run. Safe to re-run.
--
-- Rules built in:
--   * only paid (Featured or Premium) listings, and review requests need a connected Google listing;
--   * every customer of a completed job is asked the same way (Google does not allow asking only the happy ones);
--   * text messages only to customers the business has marked as having agreed to receive them;
--   * every message can be stopped by the customer; a person is asked for a review at most once in 90 days;
--   * at most one campaign message per person per channel in 7 days, and 500 campaign messages per business per day.
-- Messages are sent by the server (functions/api/notify/customers.ts), which the database calls every 10 minutes (pg_cron + pg_net)
-- using the address in notification_settings, the same row the lead alert emails use.

alter table public.projects add column if not exists completed_at timestamptz;
alter table public.projects add column if not exists sms_consent boolean not null default false;
update public.projects set completed_at = updated_at where status = 'completed' and completed_at is null;

create table if not exists public.review_settings (
  listing_id    uuid primary key references public.listings (id) on delete cascade,
  auto_request  boolean not null default false,
  use_email     boolean not null default true,
  use_sms       boolean not null default false,
  delay_hours   int not null default 24 check (delay_hours between 0 and 720),
  reminder_days int not null default 3 check (reminder_days between 0 and 30),
  email_subject text check (char_length(email_subject) <= 150),
  email_body    text check (char_length(email_body) <= 4000),
  sms_body      text check (char_length(sms_body) <= 320),
  updated_at    timestamptz not null default now()
);

create table if not exists public.customer_campaigns (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 120),
  channel      text not null check (channel in ('email', 'sms')),
  subject      text check (char_length(subject) <= 150),
  body         text not null check (char_length(body) between 1 and 4000),
  months_since int not null default 0 check (months_since between 0 and 120),
  send_at      timestamptz not null default now(),
  recipients   int not null default 0,
  canceled_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists customer_campaigns_listing_idx on public.customer_campaigns (listing_id, created_at desc);

create table if not exists public.customer_messages (
  id             uuid primary key default gen_random_uuid(),
  listing_id     uuid not null references public.listings (id) on delete cascade,
  project_id     uuid references public.projects (id) on delete set null,
  campaign_id    uuid references public.customer_campaigns (id) on delete cascade,
  kind           text not null check (kind in ('review_request', 'review_reminder', 'campaign')),
  channel        text not null check (channel in ('email', 'sms')),
  recipient      text not null,
  recipient_name text,
  status         text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'canceled', 'skipped')),
  send_at        timestamptz not null default now(),
  claimed_at     timestamptz,
  attempts       int not null default 0,
  sent_at        timestamptz,
  clicked_at     timestamptz,
  last_error     text,
  token          uuid not null unique default gen_random_uuid(),   -- the review link and the unsubscribe link
  created_at     timestamptz not null default now()
);
create index if not exists customer_messages_listing_idx on public.customer_messages (listing_id, created_at desc);
create index if not exists customer_messages_due_idx on public.customer_messages (send_at) where status = 'queued';
create index if not exists customer_messages_recipient_idx on public.customer_messages (listing_id, channel, recipient);

-- People who asked not to be written to. listing_id null means by no business.
create table if not exists public.customer_optouts (
  id         bigint generated always as identity primary key,
  listing_id uuid references public.listings (id) on delete cascade,
  channel    text not null check (channel in ('email', 'sms')),
  address    text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists customer_optouts_uniq on public.customer_optouts (coalesce(listing_id, '00000000-0000-0000-0000-000000000000'::uuid), channel, address);

alter table public.review_settings enable row level security;
alter table public.customer_campaigns enable row level security;
alter table public.customer_messages enable row level security;
alter table public.customer_optouts enable row level security;
revoke all on public.review_settings, public.customer_campaigns, public.customer_messages, public.customer_optouts from anon, authenticated;
grant select, insert, update on public.review_settings to authenticated;
grant select on public.customer_campaigns, public.customer_messages, public.customer_optouts to authenticated;
grant all on public.review_settings, public.customer_campaigns, public.customer_messages, public.customer_optouts to service_role;

drop policy if exists "Owners manage review settings" on public.review_settings;
create policy "Owners manage review settings" on public.review_settings for all to authenticated using (public.owns_listing(listing_id)) with check (public.owns_listing(listing_id));
drop policy if exists "Owners read their campaigns" on public.customer_campaigns;
create policy "Owners read their campaigns" on public.customer_campaigns for select to authenticated using (public.owns_listing(listing_id));
drop policy if exists "Owners read their customer messages" on public.customer_messages;
create policy "Owners read their customer messages" on public.customer_messages for select to authenticated using (public.owns_listing(listing_id));
drop policy if exists "Owners read their optouts" on public.customer_optouts;
create policy "Owners read their optouts" on public.customer_optouts for select to authenticated using (listing_id is not null and public.owns_listing(listing_id));

-- The address a message would go to, or null when it cannot be used.
create or replace function public.customer_address(p_channel text, p_email text, p_phone text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_channel = 'email' then case when lower(btrim(coalesce(p_email, ''))) ~ '^[^@\s,;<>]+@[^@\s,;<>]+\.[a-z]{2,}$' then lower(btrim(p_email)) end
    when p_channel = 'sms' then (
      select case when length(d) = 10 then '+1' || d when length(d) = 11 and left(d, 1) = '1' then '+' || d end
        from (select regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') as d) x)
  end;
$$;

create or replace function public.customer_opted_out(p_listing uuid, p_channel text, p_address text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.customer_optouts o where o.channel = p_channel and o.address = p_address and (o.listing_id is null or o.listing_id = p_listing))
      or (p_channel = 'email' and (exists (select 1 from public.email_optouts e where e.email = p_address)
                                   or exists (select 1 from public.email_suppressions s where s.email = p_address)));
$$;

-- Puts the review request (and its reminder) for one completed job in the queue. Returns how many requests were queued.
create or replace function public.queue_review_request(p_project uuid, p_delay interval)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.projects;
  s public.review_settings;
  v_channel text;
  v_to text;
  n int := 0;
begin
  select * into p from public.projects where id = p_project;
  if p.id is null or p.status <> 'completed' or not public.is_paid_listing(p.listing_id) then return 0; end if;
  if not exists (select 1 from public.listings l where l.id = p.listing_id and l.google_place_id is not null) then return 0; end if;
  select * into s from public.review_settings where listing_id = p.listing_id;
  foreach v_channel in array array['email', 'sms'] loop
    if v_channel = 'email' and not coalesce(s.use_email, true) then continue; end if;
    if v_channel = 'sms' and not (coalesce(s.use_sms, false) and p.sms_consent) then continue; end if;
    v_to := public.customer_address(v_channel, p.client_email, p.client_phone);
    if v_to is null or public.customer_opted_out(p.listing_id, v_channel, v_to) then continue; end if;
    if exists (select 1 from public.customer_messages m where m.listing_id = p.listing_id and m.channel = v_channel and m.recipient = v_to
                and m.kind = 'review_request' and m.status in ('queued', 'sent') and m.created_at > now() - interval '90 days') then continue; end if;
    insert into public.customer_messages (listing_id, project_id, kind, channel, recipient, recipient_name, send_at)
    values (p.listing_id, p.id, 'review_request', v_channel, v_to, p.client_name, now() + p_delay);
    if coalesce(s.reminder_days, 3) > 0 then
      insert into public.customer_messages (listing_id, project_id, kind, channel, recipient, recipient_name, send_at)
      values (p.listing_id, p.id, 'review_reminder', v_channel, v_to, p.client_name, now() + p_delay + make_interval(days => coalesce(s.reminder_days, 3)));
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.trg_projects_completed_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status <> 'completed' then new.completed_at := null;
  elsif tg_op = 'INSERT' then new.completed_at := coalesce(new.completed_at, now());
  elsif old.status <> 'completed' then new.completed_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists projects_completed_at on public.projects;
create trigger projects_completed_at before insert or update on public.projects for each row execute function public.trg_projects_completed_at();

create or replace function public.trg_projects_review_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare s public.review_settings;
begin
  begin
    if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed') then
      select * into s from public.review_settings where listing_id = new.listing_id;
      if s.auto_request then perform public.queue_review_request(new.id, make_interval(hours => s.delay_hours)); end if;
    elsif tg_op = 'UPDATE' and old.status = 'completed' and new.status <> 'completed' then
      update public.customer_messages set status = 'canceled' where project_id = new.id and status = 'queued' and kind in ('review_request', 'review_reminder');
    end if;
  exception when others then
    raise warning 'review request not queued: %', sqlerrm; -- never block saving a job
  end;
  return null;
end;
$$;
drop trigger if exists projects_review_request on public.projects;
create trigger projects_review_request after insert or update of status on public.projects for each row execute function public.trg_projects_review_request();

-- The "Request a review" button on a completed job: sends now instead of after the delay.
create or replace function public.request_review(p_project uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare p public.projects;
begin
  if not public.owns_project(p_project) then raise exception 'Project not found'; end if;
  select * into p from public.projects where id = p_project;
  if p.status <> 'completed' then raise exception 'Mark the job completed first'; end if;
  if not public.is_paid_listing(p.listing_id) then raise exception 'Review requests are part of the Featured plan'; end if;
  if not exists (select 1 from public.listings l where l.id = p.listing_id and l.google_place_id is not null) then raise exception 'Connect your Google listing first'; end if;
  return public.queue_review_request(p_project, interval '0');
end;
$$;

-- Past customers a campaign can reach: one row per address, taken from the latest completed job, and only when that job is old enough.
create or replace function public.campaign_audience(p_listing uuid, p_channel text, p_months int)
returns table (project_id uuid, address text, name text)
language sql
stable
security definer
set search_path = public
as $$
  select x.id, x.address, x.client_name from (
    select distinct on (public.customer_address(p_channel, p.client_email, p.client_phone))
           p.id, public.customer_address(p_channel, p.client_email, p.client_phone) as address, p.client_name, p.completed_at, p.sms_consent
      from public.projects p
     where p.listing_id = p_listing and p.status = 'completed'
     order by public.customer_address(p_channel, p.client_email, p.client_phone), p.completed_at desc
  ) x
  where x.address is not null
    and x.completed_at <= now() - make_interval(months => greatest(p_months, 0))
    and (p_channel = 'email' or x.sms_consent)
    and not public.customer_opted_out(p_listing, p_channel, x.address)
    and not exists (select 1 from public.customer_messages m where m.listing_id = p_listing and m.channel = p_channel and m.recipient = x.address
                     and m.kind = 'campaign' and m.status in ('queued', 'sent') and greatest(m.send_at, m.created_at) > now() - interval '7 days');
$$;

create or replace function public.campaign_audience_count(p_channel text, p_months int default 0)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.listing_owners o, public.campaign_audience(o.listing_id, p_channel, p_months) a where o.user_id = auth.uid();
$$;

create or replace function public.send_customer_campaign(p_name text, p_channel text, p_subject text, p_body text, p_months int default 0, p_send_at timestamptz default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing uuid;
  v_id uuid;
  v_today int;
  n int;
begin
  select listing_id into v_listing from public.listing_owners where user_id = auth.uid() limit 1;
  if v_listing is null then raise exception 'No business on this account'; end if;
  if not public.is_paid_listing(v_listing) then raise exception 'Campaigns are part of the Featured plan'; end if;
  if p_channel not in ('email', 'sms') then raise exception 'Choose email or text message'; end if;
  if btrim(coalesce(p_name, '')) = '' or btrim(coalesce(p_body, '')) = '' then raise exception 'Add a name and a message'; end if;
  if p_channel = 'email' and btrim(coalesce(p_subject, '')) = '' then raise exception 'Add a subject'; end if;
  if p_channel = 'sms' and char_length(p_body) > 320 then raise exception 'Keep text messages to 320 characters'; end if;
  if p_send_at is not null and p_send_at > now() + interval '90 days' then raise exception 'Choose a date within 90 days'; end if;
  perform pg_advisory_xact_lock(hashtext('campaign:' || v_listing));   -- two clicks cannot both send
  select count(*) into n from public.campaign_audience(v_listing, p_channel, p_months);
  if n = 0 then raise exception 'No customers match yet'; end if;
  select count(*) into v_today from public.customer_messages where listing_id = v_listing and kind = 'campaign' and created_at > now() - interval '24 hours';
  if v_today + n > 500 then raise exception 'That is over the limit of 500 campaign messages a day'; end if;

  insert into public.customer_campaigns (listing_id, name, channel, subject, body, months_since, send_at, recipients)
  values (v_listing, btrim(p_name), p_channel, case when p_channel = 'email' then btrim(p_subject) end, btrim(p_body), greatest(p_months, 0), coalesce(p_send_at, now()), n)
  returning id into v_id;
  insert into public.customer_messages (listing_id, project_id, campaign_id, kind, channel, recipient, recipient_name, send_at)
  select v_listing, a.project_id, v_id, 'campaign', p_channel, a.address, a.name, coalesce(p_send_at, now())
    from public.campaign_audience(v_listing, p_channel, p_months) a;
  return n;
end;
$$;

-- Stops what has not gone out yet: a whole campaign, or one message.
create or replace function public.cancel_customer_messages(p_campaign uuid default null, p_message uuid default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  update public.customer_messages m set status = 'canceled'
   where m.status = 'queued' and (m.campaign_id = p_campaign or m.id = p_message) and public.owns_listing(m.listing_id);
  get diagnostics n = row_count;
  update public.customer_campaigns c set canceled_at = now() where c.id = p_campaign and n > 0 and public.owns_listing(c.listing_id);
  return n;
end;
$$;

-- Server code claims the messages that are due (safe if two senders run at once). p_listing limits it to one business.
create or replace function public.claim_customer_messages(p_limit int, p_channels text[], p_listing uuid default null)
returns table (
  id uuid, channel text, kind text, recipient text, recipient_name text, token uuid, subject text, body text,
  job text, business_name text, business_address text, reply_to text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  update public.customer_messages m set status = 'skipped', last_error = 'the customer opted out'
   where m.status = 'queued' and m.send_at <= now() and public.customer_opted_out(m.listing_id, m.channel, m.recipient);
  update public.customer_messages m set status = 'skipped', last_error = 'the plan or Google connection ended'
   where m.status = 'queued' and m.send_at <= now()
     and (not public.is_paid_listing(m.listing_id)
          or (m.kind <> 'campaign' and not exists (select 1 from public.listings l where l.id = m.listing_id and l.google_place_id is not null)));
  -- No reminder when the customer already opened the review link, or the first request never went out.
  update public.customer_messages m set status = 'skipped', last_error = 'reminder not needed'
   where m.status = 'queued' and m.send_at <= now() and m.kind = 'review_reminder'
     and exists (select 1 from public.customer_messages r where r.project_id = m.project_id and r.channel = m.channel and r.recipient = m.recipient
                  and r.kind = 'review_request' and (r.clicked_at is not null or r.status in ('failed', 'canceled', 'skipped')));

  return query
  with picked as (
    select m.id from public.customer_messages m
     where m.status = 'queued' and m.send_at <= now() and m.attempts < 3 and m.channel = any (p_channels)
       and (p_listing is null or m.listing_id = p_listing)
       and (m.claimed_at is null or m.claimed_at < now() - interval '10 minutes')
       and not (m.kind = 'review_reminder' and exists (select 1 from public.customer_messages r where r.project_id = m.project_id and r.channel = m.channel
                  and r.recipient = m.recipient and r.kind = 'review_request' and r.status = 'queued'))
     order by m.send_at
     limit greatest(p_limit, 0)
     for update skip locked
  ), marked as (
    update public.customer_messages m set attempts = m.attempts + 1, claimed_at = now()
      from picked where m.id = picked.id
    returning m.*
  )
  select m.id, m.channel, m.kind, m.recipient, m.recipient_name, m.token,
         case when m.kind = 'campaign' then c.subject else s.email_subject end,
         case when m.kind = 'campaign' then c.body when m.channel = 'sms' then s.sms_body else s.email_body end,
         p.name, l.business_name, concat_ws(', ', nullif(l.address, ''), l.city, l.state),
         coalesce(public.customer_address('email', l.email, null),
                  (select u.email::text from public.listing_owners o join auth.users u on u.id = o.user_id where o.listing_id = l.id limit 1))
    from marked m
    join public.listings l on l.id = m.listing_id
    left join public.customer_campaigns c on c.id = m.campaign_id
    left join public.review_settings s on s.listing_id = m.listing_id
    left join public.projects p on p.id = m.project_id;
end;
$$;

create or replace function public.finish_customer_messages(p_sent uuid[], p_failed jsonb default '{}', p_optout uuid[] default '{}')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.customer_messages set status = 'sent', sent_at = now(), last_error = null where id = any (p_sent);
  update public.customer_messages m set last_error = left(f.value, 300), status = case when m.attempts >= 3 then 'failed' else m.status end
    from jsonb_each_text(coalesce(p_failed, '{}'::jsonb)) f where m.id = f.key::uuid;
  insert into public.customer_optouts (listing_id, channel, address)
  select null, m.channel, m.recipient from public.customer_messages m where m.id = any (p_optout)
  on conflict do nothing;
  update public.customer_messages set status = 'skipped', last_error = 'the customer opted out' where id = any (p_optout);
end;
$$;

-- The review link in a message: notes the visit and says which Google place to send the customer to.
create or replace function public.open_review_link(p_token uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_listing uuid;
begin
  update public.customer_messages set clicked_at = coalesce(clicked_at, now()) where token = p_token returning listing_id into v_listing;
  return (select l.google_place_id from public.listings l where l.id = v_listing);
end;
$$;

-- The stop link in a message: no more messages from that business on that channel.
create or replace function public.unsubscribe_customer(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare m public.customer_messages;
begin
  select * into m from public.customer_messages where token = p_token;
  if m.id is null then return false; end if;
  insert into public.customer_optouts (listing_id, channel, address) values (m.listing_id, m.channel, m.recipient) on conflict do nothing;
  update public.customer_messages set status = 'canceled' where listing_id = m.listing_id and channel = m.channel and recipient = m.recipient and status = 'queued';
  return true;
end;
$$;

-- Called on a timer: asks the server to send what is due.
create or replace function public.kick_customer_messages()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare cfg public.notification_settings;
begin
  if not exists (select 1 from public.customer_messages where status = 'queued' and send_at <= now()) then return; end if;
  select * into cfg from public.notification_settings where id = 1;
  if cfg.endpoint is null or cfg.secret is null then return; end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using regexp_replace(cfg.endpoint, '/api/notify/.*$', '/api/notify/customers'),
          jsonb_build_object('Content-Type', 'application/json', 'X-Notify-Secret', cfg.secret), '{"kick": true}'::jsonb;
exception when others then
  raise warning 'could not start sending: %', sqlerrm;
end;
$$;

revoke all on function public.customer_address(text, text, text) from public, anon;
revoke all on function public.customer_opted_out(uuid, text, text), public.queue_review_request(uuid, interval), public.trg_projects_completed_at(), public.trg_projects_review_request(),
  public.campaign_audience(uuid, text, int), public.claim_customer_messages(int, text[], uuid), public.finish_customer_messages(uuid[], jsonb, uuid[]),
  public.open_review_link(uuid), public.unsubscribe_customer(uuid), public.kick_customer_messages() from public, anon, authenticated;
revoke all on function public.request_review(uuid), public.campaign_audience_count(text, int), public.send_customer_campaign(text, text, text, text, int, timestamptz),
  public.cancel_customer_messages(uuid, uuid) from public, anon;
grant execute on function public.customer_address(text, text, text) to authenticated, service_role;
grant execute on function public.request_review(uuid), public.campaign_audience_count(text, int), public.send_customer_campaign(text, text, text, text, int, timestamptz),
  public.cancel_customer_messages(uuid, uuid) to authenticated;
grant execute on function public.claim_customer_messages(int, text[], uuid), public.finish_customer_messages(uuid[], jsonb, uuid[]), public.open_review_link(uuid), public.unsubscribe_customer(uuid) to service_role;

-- The timer. Skipped quietly where pg_cron is not available.
do $$
begin
  create extension if not exists pg_cron;
  execute $cron$ select cron.schedule('customer-messages', '*/10 * * * *', 'select public.kick_customer_messages()') $cron$;
exception when others then
  raise notice 'pg_cron is not available, so schedule a call to /api/notify/customers every 10 minutes instead (%)', sqlerrm;
end $$;
