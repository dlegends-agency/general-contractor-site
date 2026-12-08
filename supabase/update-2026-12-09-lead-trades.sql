-- Permits and government bids for every trade, matched to the services on a business's listing (they were HVAC only).
-- Run AFTER every earlier file (it replaces functions from schema-opportunities.sql, schema-revamp.sql and the 2026-11-25 admin update).
-- Supabase: SQL Editor > New query > paste > Run. Safe to re-run. If you re-run one of those earlier files on its own, run this one again.

-- 1. The trades a lead can be for ------------------------------------------------------------------------------
alter table public.public_permits drop constraint if exists public_permits_hvac_only;
alter table public.public_permits drop constraint if exists public_permits_trade_check;
alter table public.public_permits add constraint public_permits_trade_check check (trade in (
  'HVAC', 'Plumbing', 'Electrical', 'Roofing', 'Painting & Flooring', 'General construction', 'Foundation & Concrete',
  'Fence & Walls', 'Windows & Doors', 'Pool & Spa', 'Solar', 'Demolition', 'Irrigation & Landscaping'));

-- The trades a notice is for. Notices saved before this column existed were all HVAC.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'gov_bids' and column_name = 'trades') then
    alter table public.gov_bids add column trades text[] not null default '{}';
    update public.gov_bids set trades = '{HVAC}';
  end if;
end $$;

-- 2. Which trades does this business want? ------------------------------------------------------------------------
-- Reads trade words in a piece of text, such as a service name. A service can cover several trades ("Electrical" includes solar).
create or replace function public.trades_in(p_text text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select coalesce(array_agg(m.trade), '{}')
  from (values
    ('HVAC',                     '\m(hvac|heating|cooling|furnace|heat ?pump|thermostat|air[- ]?condition|a/c|ac\M|air\M|duct)'),
    ('Plumbing',                 '\m(plumb|water heater|drain|sewer|repipe)'),
    ('Electrical',               '\m(electric|wiring|rewir|lighting)'),
    ('Roofing',                  '\m(roof|shingle|gutter)'),
    ('Painting & Flooring',      '\m(paint|floor|drywall|tile|carpet)'),
    ('General construction',     '\m(remodel|renovat|addition|new build|new construction|general contract|construction|builder|home improvement|kitchen|bath|cabinet|countertop|carpent|handyman|paint|floor)'),
    ('Foundation & Concrete',    '\m(foundation|concrete|masonry|slab|driveway|addition|new build)'),
    ('Fence & Walls',            '\m(fence|fencing|deck|retaining wall|pergola)'),
    ('Windows & Doors',          '\m(window|door|glass|glazing|home remodel)'),
    ('Pool & Spa',               '\m(pool|spas?\M)'),
    ('Solar',                    '\m(solar|photovoltaic|electric)'),
    ('Demolition',               '\m(demolition|demo\M|excavat|addition|new build)'),
    ('Irrigation & Landscaping', '\m(irrigation|sprinkler|landscap|lawn|plumb)')
  ) as m (trade, pattern)
  where p_text ~* m.pattern;
$$;

-- From the listing's services. When they name no trade (free accounts cannot edit services), from the business name and description,
-- and when those name none either, every trade. "General Contracting" alone is what an import writes when it knows no services, so the
-- name and description are read as well.
create or replace function public.lead_trades(p_listing uuid)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select case
    when li.services = array['General Contracting'] then array(select distinct unnest(s.t || n.t))
    when cardinality(s.t) > 0 then s.t
    when cardinality(n.t) > 0 then n.t
    else array['HVAC', 'Plumbing', 'Electrical', 'Roofing', 'Painting & Flooring', 'General construction', 'Foundation & Concrete',
  'Fence & Walls', 'Windows & Doors', 'Pool & Spa', 'Solar', 'Demolition', 'Irrigation & Landscaping']
  end
  from public.listings li
  cross join lateral (select public.trades_in(array_to_string(li.services, ', ')) as t) s
  cross join lateral (select public.trades_in(concat_ws('. ', li.business_name, li.description)) as t) n
  where li.id = p_listing;
$$;
revoke all on function public.trades_in(text) from public, anon, authenticated;
revoke all on function public.lead_trades(uuid) from public, anon, authenticated;

-- 3. What a contractor sees: their area and their trades, plus anything they already unlocked ------------------------
create or replace function public.my_permits()
returns table (
  id uuid, imported_at timestamptz, source text, source_id text, city text, permit_type text, issued_on date, trade text,
  value_usd numeric, property_class text, summary text, description text, address text, zip text, contractor_name text,
  people jsonb, source_url text, unlocked boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.imported_at, p.source, p.source_id, p.city, p.permit_type, p.issued_on, p.trade,
         p.value_usd, p.property_class, p.summary,
         case when u.item_id is not null or pm.yes then p.description end,
         case when u.item_id is not null or pm.yes then p.address end,
         p.zip,
         case when u.item_id is not null or pm.yes then p.contractor_name end,
         case when u.item_id is not null or pm.yes then p.people
              else (select coalesce(jsonb_agg(jsonb_build_object('role', x -> 'role')), '[]'::jsonb) from jsonb_array_elements(p.people) x) end,
         case when u.item_id is not null or pm.yes then p.source_url end,
         (u.item_id is not null or pm.yes)
  from public.listing_owners o
  cross join lateral (select public.is_premium(o.listing_id) as yes, public.lead_trades(o.listing_id) as trades) pm
  join public.public_permits p on (p.trade = any (pm.trades) and public.listing_reaches(o.listing_id, p.city, 'TX', p.zip))
    or exists (select 1 from public.opportunity_unlocks x where x.listing_id = o.listing_id and x.kind = 'permit' and x.item_id = p.id)
  left join public.opportunity_unlocks u on u.listing_id = o.listing_id and u.kind = 'permit' and u.item_id = p.id
  where o.user_id = auth.uid()
  order by (u.item_id is null), p.issued_on desc nulls last
  limit 1000;
$$;

drop function if exists public.my_bids(); -- its columns changed in update-2026-12-09-lead-trades.sql
create or replace function public.my_bids()
returns table (
  id uuid, imported_at timestamptz, notice_id text, title text, solicitation_number text, agency text, department text, office text,
  notice_type text, posted_at timestamptz, response_due timestamptz, set_aside text, set_aside_code text, naics text, psc text,
  relevance text, city text, state text, zip text, address text, contacts jsonb, description text, sam_url text, info_url text,
  summary text, unlocked boolean, trades text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select b.id, b.imported_at, b.notice_id, b.title,
         case when u.item_id is not null or pm.yes then b.solicitation_number end,
         b.agency, b.department, b.office,
         b.notice_type, b.posted_at, b.response_due, b.set_aside, b.set_aside_code, b.naics, b.psc,
         b.relevance, b.city, b.state, b.zip,
         case when u.item_id is not null or pm.yes then b.address end,
         case when u.item_id is not null or pm.yes then b.contacts
              else (select coalesce(jsonb_agg(jsonb_build_object('title', x -> 'title')), '[]'::jsonb) from jsonb_array_elements(b.contacts) x) end,
         case when u.item_id is not null or pm.yes then b.description end,
         case when u.item_id is not null or pm.yes then b.sam_url end,
         case when u.item_id is not null or pm.yes then b.info_url end,
         b.summary,
         (u.item_id is not null or pm.yes),
         b.trades
  from public.listing_owners o
  cross join lateral (select public.is_premium(o.listing_id) as yes, public.lead_trades(o.listing_id) as trades) pm
  join public.gov_bids b on (b.trades && pm.trades and public.listing_reaches(o.listing_id, b.city, b.state, b.zip))
    or exists (select 1 from public.opportunity_unlocks x where x.listing_id = o.listing_id and x.kind = 'bid' and x.item_id = b.id)
  left join public.opportunity_unlocks u on u.listing_id = o.listing_id and u.kind = 'bid' and u.item_id = b.id
  where o.user_id = auth.uid()
  order by (u.item_id is null), b.posted_at desc nulls last
  limit 1000;
$$;

revoke all on function public.my_permits() from public, anon;
revoke all on function public.my_bids() from public, anon;
grant execute on function public.my_permits() to authenticated;
grant execute on function public.my_bids() to authenticated;

-- Nobody can pay for a lead that was never sent to them.
create or replace function public.opportunity_reaches(p_kind text, p_item uuid, p_listing uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.opportunity_unlocks u where u.listing_id = p_listing and u.kind = p_kind and u.item_id = p_item)
    or case when p_kind = 'permit'
      then exists (select 1 from public.public_permits p where p.id = p_item and p.trade = any (public.lead_trades(p_listing))
                     and public.listing_reaches(p_listing, p.city, 'TX', p.zip))
      else exists (select 1 from public.gov_bids b where b.id = p_item and b.trades && public.lead_trades(p_listing)
                     and public.listing_reaches(p_listing, b.city, b.state, b.zip)) end;
$$;

-- 4. The daily email summary counts the same leads ------------------------------------------------------------------
create or replace function public.queue_opportunity_digests()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_since timestamptz;
  v_permits int;
  v_bids int;
  v_high jsonb;
  v_trades text[];
  n int := 0;
begin
  for r in
    select o.listing_id
    from public.listing_owners o
    join public.listings li on li.id = o.listing_id
    where o.notify_email and li.status = 'published'
  loop
    v_trades := public.lead_trades(r.listing_id);
    -- A first summary looks back a week; after that it counts from the previous summary.
    select coalesce(max(d.created_at), now() - interval '7 days') into v_since from public.opportunity_digests d where d.listing_id = r.listing_id;

    select count(*)::int into v_permits from public.public_permits p
     where p.trade = any (v_trades) and p.imported_at > v_since and public.listing_reaches(r.listing_id, p.city, 'TX', p.zip);
    select count(*)::int into v_bids from public.gov_bids b
     where b.trades && v_trades and b.imported_at > v_since and public.listing_reaches(r.listing_id, b.city, b.state, b.zip);
    continue when v_permits + v_bids = 0;

    select coalesce(jsonb_agg(x.h order by x.t desc), '[]'::jsonb) into v_high from (
      select * from (
        select jsonb_build_object('kind', 'bid', 'title', b.title, 'city', b.city) as h, b.imported_at as t
          from public.gov_bids b where b.trades && v_trades and b.imported_at > v_since and public.listing_reaches(r.listing_id, b.city, b.state, b.zip)
        union all
        select jsonb_build_object('kind', 'permit', 'title', p.summary, 'city', p.city), p.imported_at
          from public.public_permits p where p.trade = any (v_trades) and p.imported_at > v_since and public.listing_reaches(r.listing_id, p.city, 'TX', p.zip)
      ) y order by t desc limit 3
    ) x;

    insert into public.opportunity_digests (listing_id, since, permits, bids, highlights) values (r.listing_id, v_since, v_permits, v_bids, v_high);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- 5. The admin's views of who gets what ------------------------------------------------------------------------------
create or replace function public.admin_listing_opportunities(p_listing uuid)
returns table (kind text, item_id uuid, title text, city text, state text, happened_on date, unlocked boolean)
language sql stable security definer set search_path = public as $$
  (select 'permit'::text, p.id, p.summary, p.city, 'TX'::text, p.issued_on,
          exists (select 1 from public.opportunity_unlocks u where u.listing_id = p_listing and u.kind = 'permit' and u.item_id = p.id)
     from public.public_permits p
    where public.is_admin() and p.trade = any (public.lead_trades(p_listing)) and public.listing_reaches(p_listing, p.city, 'TX', p.zip)
    order by p.issued_on desc nulls last limit 200)
  union all
  (select 'bid'::text, b.id, b.title, b.city, b.state, b.posted_at::date,
          exists (select 1 from public.opportunity_unlocks u where u.listing_id = p_listing and u.kind = 'bid' and u.item_id = b.id)
     from public.gov_bids b
    where public.is_admin() and b.trades && public.lead_trades(p_listing) and public.listing_reaches(p_listing, b.city, b.state, b.zip)
    order by b.posted_at desc nulls last limit 200);
$$;
revoke all on function public.admin_listing_opportunities(uuid) from public, anon;
grant execute on function public.admin_listing_opportunities(uuid) to authenticated;

-- The other direction: for one permit or government bid, every local business that reaches it (directory listings by area and trade, claimed or
-- not) and every government vendor matched to it (by NAICS / NIGP code, location and set-aside). Admin > Directory > Bids & permits.
create or replace function public.admin_opportunity_matches(p_kind text, p_item uuid)
returns table (source text, id uuid, name text, city text, state text, phone text, email text, claimed boolean, listing_id uuid, slug text, score int, reasons text[])
language sql stable security definer set search_path = public as $$
  (select 'listing'::text, li.id, li.business_name, li.city, li.state, li.phone, li.email,
          exists (select 1 from public.listing_owners o where o.listing_id = li.id), li.id, li.slug, null::int, null::text[]
     from public.listings li
    where public.is_admin() and li.status = 'published'
      and case when p_kind = 'permit'
            then exists (select 1 from public.public_permits p where p.id = p_item and p.trade = any (public.lead_trades(li.id)) and public.listing_reaches(li.id, p.city, 'TX', p.zip))
            else exists (select 1 from public.gov_bids b where b.id = p_item and b.trades && public.lead_trades(li.id) and public.listing_reaches(li.id, b.city, b.state, b.zip)) end
    order by 8 desc, li.business_name limit 300)
  union all
  (select 'vendor'::text, v.id, v.name, v.city, v.state, v.phone, v.email,
          exists (select 1 from public.listing_owners o where o.listing_id = v.listing_id), v.listing_id,
          (select l2.slug from public.listings l2 where l2.id = v.listing_id), m.score, m.reasons
     from public.vendor_matches m join public.gov_vendors v on v.id = m.vendor_id
    where public.is_admin() and case when p_kind = 'permit' then m.permit_id = p_item else m.bid_id = p_item end
    order by m.score desc limit 300);
$$;
revoke all on function public.admin_opportunity_matches(text, uuid) from public, anon;
grant execute on function public.admin_opportunity_matches(text, uuid) to authenticated;

-- Government vendors for every trade -----------------------------------------------------------------------------------------------
-- The same rows as scripts/vendors/nigp.mjs. Plumbing was a weak HVAC signal before and is now a trade of its own; a weight you
-- changed yourself is left alone.
update public.naics_nigp_map set weight = 100, note = 'Plumbing maintenance and repair'
 where naics = '238220' and nigp_class = '910' and nigp_item = '60' and weight = 25;
insert into public.naics_nigp_map (naics, nigp_class, nigp_item, weight, note) values
  ('238220', '910', '36', 100, 'Heating, air conditioning and ventilation maintenance, repair and installation services'),
  ('238220', '914', '50', 100, 'Heating, air conditioning and ventilation (new construction)'),
  ('238220', '910', '26', 80, 'Furnace services'),
  ('238220', '936', '67', 70, 'Refrigeration equipment maintenance and repair'),
  ('238220', '910', '04', 60, 'Air duct cleaning services'),
  ('238220', '910', '17', 60, 'HVAC / energy computerized control systems'),
  ('238220', '031', '03', 35, 'Commercial and industrial air conditioner systems'),
  ('238220', '031', '06', 35, 'Central air conditioning and heating systems'),
  ('238220', '031', '51', 30, 'Central heating furnaces'),
  ('333415', '031', null, 40, 'Air conditioning and warm air heating equipment'),
  ('811310', '936', '67', 50, 'Commercial equipment repair: refrigeration'),
  ('238220', '910', '60', 100, 'Plumbing maintenance and repair'),
  ('238220', '914', '68', 100, 'Plumbing (new construction)'),
  ('238210', '910', '82', 100, 'Wiring and other electrical maintenance and repair'),
  ('238210', '914', '38', 100, 'Electrical (new construction)'),
  ('238160', '910', '66', 100, 'Roofing, gutters and downspouts'),
  ('238160', '914', '73', 100, 'Roofing and siding (new construction)'),
  ('238160', '910', '85', 50, 'Skylight services'),
  ('238320', '910', '54', 100, 'Painting, including caulking'),
  ('238320', '914', '61', 100, 'Painting and wallpapering (new construction)'),
  ('238320', '910', '74', 60, 'Wallpapering'),
  ('238330', '910', '25', 100, 'Flooring'),
  ('238330', '914', '44', 100, 'Flooring (new construction)'),
  ('238330', '910', '09', 60, 'Carpet installation and repair'),
  ('238340', '910', '73', 80, 'Tile and stone'),
  ('238340', '914', '83', 80, 'Tile and marble (new construction)'),
  ('236118', '910', '65', 100, 'Remodeling and alteration'),
  ('236118', '910', '06', 60, 'Carpentry'),
  ('236118', '914', '27', 60, 'Carpentry (new construction)'),
  ('236118', '910', '75', 60, 'Wall and ceiling'),
  ('236118', '910', '45', 60, 'Lathing and plastering'),
  ('236118', '914', '64', 60, 'Plastering (new construction)'),
  ('236118', '910', '86', 60, 'Siding'),
  ('236118', '910', '24', 60, 'Fire and water damage restoration'),
  ('236118', '910', '42', 60, 'Kitchen and bathroom fixture repair'),
  ('236118', '910', '78', 50, 'Weatherization and waterproofing'),
  ('236220', '910', '65', 100, 'Remodeling and alteration'),
  ('236220', '914', '84', 40, 'Trade services, not otherwise classified'),
  ('236220', '912', null, 15, 'General construction services (weak signal on its own)'),
  ('236220', '914', null, 15, 'Trade construction services (weak signal on its own)'),
  ('238110', '914', '30', 100, 'Concrete (new construction)'),
  ('238110', '910', '51', 100, 'Masonry, concrete and stucco'),
  ('238110', '910', '08', 80, 'Concrete raising and undersealing'),
  ('238110', '910', '05', 80, 'Building and house leveling'),
  ('238140', '914', '55', 80, 'Masonry (new construction)'),
  ('238990', '988', '15', 100, 'Fence installation, maintenance and repair'),
  ('238150', '910', '30', 80, 'Glass replacement'),
  ('238150', '914', '47', 100, 'Glass and glazing (new construction)'),
  ('238150', '910', '79', 100, 'Windows, metal'),
  ('238350', '910', '80', 100, 'Windows, wood'),
  ('238350', '910', '14', 100, 'Door installation, metal'),
  ('238350', '910', '15', 100, 'Door installation, wood'),
  ('238290', '910', '55', 80, 'Overhead door services'),
  ('238990', '912', '63', 100, 'Swimming pool maintenance and repair'),
  ('238210', '939', '38', 100, 'Solar energy systems installation'),
  ('238910', '912', '40', 100, 'Demolition services'),
  ('561730', '988', '52', 100, 'Landscaping'),
  ('561730', '934', '37', 100, 'Irrigation systems installation and repair'),
  ('561730', '912', '27', 80, 'Irrigation system construction'),
  ('561730', '988', '36', 50, 'Grounds maintenance and mowing'),
  ('561730', '988', '88', 50, 'Tree trimming')
on conflict do nothing;
