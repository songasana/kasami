create extension if not exists btree_gist with schema extensions;

create table public.markets (
  id text primary key,
  city text not null,
  country text not null,
  currency text not null,
  locale text not null,
  created_at timestamptz not null default now(),
  check ((country, currency) in (('RW','RWF'), ('DO','DOP')))
);

insert into public.markets (id, city, country, currency, locale) values
  ('kigali','Kigali','RW','RWF','en-RW'),
  ('santo-domingo','Santo Domingo','DO','DOP','es-DO'),
  ('santiago','Santiago','DO','DOP','es-DO');

create table public.operators (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.hosts (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  created_at timestamptz not null default now()
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts,
  market_id text not null references public.markets,
  slug text not null unique,
  name text not null,
  neighborhood text not null,
  bedrooms integer not null check (bedrooms >= 0),
  monthly_rent integer not null check (monthly_rent > 0),
  deposit integer not null check (deposit >= 0),
  minimum_nights integer not null check (minimum_nights > 0),
  status text not null default 'draft' check (status in ('draft','published')),
  published_by uuid references auth.users on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create index published_rents on public.listings (market_id, monthly_rent)
  where status = 'published';

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings on delete cascade,
  object_path text not null unique,
  alt_text text not null,
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  unique (listing_id, position)
);

create table public.availability_windows (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings on delete cascade,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date > start_date),
  exclude using gist (listing_id with =, daterange(start_date,end_date) with &&)
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings,
  host_id uuid not null references public.hosts,
  renter_name text not null,
  renter_email text not null,
  message text,
  move_in date,
  move_out date,
  expires_at timestamptz not null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check ((move_in is null) = (move_out is null) and move_out > move_in),
  check (expires_at > created_at and (verified_at is null or verified_at < expires_at))
);

create table public.delivery_attempts (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.inquiries,
  attempt_number integer not null check (attempt_number > 0),
  recipient_email text not null,
  state text not null default 'queued' check (state in ('queued','accepted','delivered','failed')),
  provider_message_id text unique,
  failure_code text,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (inquiry_id, attempt_number),
  check ((state = 'delivered') = (delivered_at is not null))
);

-- Publish drafts only after adding availability. Preserve the previous audit fields on edits.
create function public.track_publication() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.published_at := old.published_at;
  new.published_by := old.published_by;
  if new.status = 'published' and old.status is distinct from 'published' then
    if not exists (select from public.availability_windows where listing_id = new.id) then
      raise exception 'Add availability before publishing';
    end if;
    new.published_at := now();
    new.published_by := auth.uid();
  end if;
  return new;
end;
$$;
create trigger publication before insert or update on public.listings
  for each row execute function public.track_publication();

create function public.guard_availability() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.listing_id = old.listing_id then
    return new;
  end if;
  perform 1 from public.listings where id = old.listing_id and status = 'draft' for update;
  if not found and exists (select from public.listings where id = old.listing_id) then
    raise exception 'Unpublish before removing availability';
  end if;
  if tg_op = 'UPDATE' then return new; end if;
  return old;
end;
$$;
create trigger preserve_availability before delete or update on public.availability_windows
  for each row execute function public.guard_availability();

-- Explicit grants also cover installations with permissive default privileges.
do $$
declare
  t text;
begin
  foreach t in array array['markets','operators','hosts','listings','listing_photos',
                            'availability_windows','inquiries','delivery_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  foreach t in array array['hosts','listings','listing_photos','availability_windows'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy manage on public.%I for all to authenticated
      using (exists (select from public.operators where id = (select auth.uid())))', t);
  end loop;
end;
$$;

grant select on public.operators to authenticated;
create policy own_membership on public.operators for select to authenticated
  using (id = (select auth.uid()));
grant select on public.markets to anon, authenticated;
create policy read_markets on public.markets for select to anon, authenticated using (true);

-- Owner-executed views intentionally project only public fields across operator-only tables.
create view public.published_listings with (security_barrier = true) as
  select slug, market_id, name, neighborhood, bedrooms, monthly_rent, deposit, minimum_nights
  from public.listings where status = 'published';
create view public.published_windows with (security_barrier = true) as
  select l.slug, w.start_date, w.end_date from public.listings l
  join public.availability_windows w on w.listing_id = l.id where l.status = 'published';
create view public.published_photos with (security_barrier = true) as
  select l.slug, p.object_path, p.alt_text, p.position from public.listings l
  join public.listing_photos p on p.listing_id = l.id where l.status = 'published';

revoke all on public.published_listings, public.published_windows, public.published_photos
  from public, anon, authenticated;
grant select on public.published_listings, public.published_windows, public.published_photos
  to anon, authenticated, service_role;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('listing-photos','listing-photos',false,array['image/jpeg','image/png','image/webp']);

create policy manage_listing_objects on storage.objects for all to authenticated
  using (bucket_id = 'listing-photos' and exists
    (select from public.operators where id = (select auth.uid())));
create policy read_listing_objects on storage.objects for select to anon, authenticated
  using (bucket_id = 'listing-photos' and exists
    (select from public.published_photos where object_path = storage.objects.name));
