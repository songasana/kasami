alter table public.listings
  add column description text check (length(description) <= 2000),
  add column amenities text[] not null default '{}' check (cardinality(amenities) <= 30),
  add column utilities text check (length(utilities) <= 500),
  add column wifi text check (length(wifi) <= 300),
  add column house_rules text check (length(house_rules) <= 1000);

create or replace view public.published_listings with (security_barrier = true) as
  select slug, market_id, name, neighborhood, bedrooms, monthly_rent, deposit, minimum_nights,
         description, amenities, utilities, wifi, house_rules
  from public.listings where status = 'published';

-- Run as the caller so inventory policies also apply inside this transaction.
create or replace function public.save_listing_draft(
  draft_id uuid, details jsonb, periods jsonb
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  host uuid := (details->>'host_id')::uuid;
  item public.listings;
begin
  if not exists (select from public.operators where id = auth.uid()) then
    raise exception 'Operator access required';
  end if;
  if draft_id is not null then
    perform 1 from public.listings where id = draft_id and status = 'draft' for update;
    if not found then raise exception 'Draft unavailable. Reload your listings.'; end if;
  end if;
  if host is null then
    insert into public.hosts(display_name, email)
    values (nullif(trim(details->>'host_name'), ''), trim(details->>'email'))
    returning id into host;
  end if;

  item := jsonb_populate_record(null::public.listings, details);
  if draft_id is null then
    insert into public.listings(host_id, market_id, slug, name, neighborhood,
                                bedrooms, monthly_rent, deposit, minimum_nights)
    values (host, item.market_id, item.slug, item.name, item.neighborhood,
            item.bedrooms, item.monthly_rent, item.deposit, item.minimum_nights)
    returning id into draft_id;
  else
    update public.listings set host_id = host, market_id = item.market_id,
      slug = item.slug, name = item.name, neighborhood = item.neighborhood,
      bedrooms = item.bedrooms, monthly_rent = item.monthly_rent,
      deposit = item.deposit, minimum_nights = item.minimum_nights
    where id = draft_id;
    delete from public.availability_windows where listing_id = draft_id;
  end if;

  update public.listings set
    description = item.description, amenities = coalesce(item.amenities, '{}'),
    utilities = item.utilities, wifi = item.wifi, house_rules = item.house_rules
  where id = draft_id;

  -- Collapse adjacent or overlapping periods into continuous stays.
  insert into public.availability_windows(listing_id, start_date, end_date)
  select draft_id, lower(span), upper(span)
  from (
    select unnest(range_agg(daterange(start_date, end_date))) as span
    from jsonb_to_recordset(periods) as p(start_date date, end_date date)
  ) merged;
  if not found then raise exception 'Add at least one availability period'; end if;
  return draft_id;
end;
$$;
revoke all on function public.save_listing_draft(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.save_listing_draft(uuid,jsonb,jsonb) to authenticated;
