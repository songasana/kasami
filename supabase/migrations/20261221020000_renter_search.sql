create function public.search_homes(
  city_id text, move_in date default null, move_out date default null,
  budget numeric default null
) returns table (
  slug text, name text, neighborhood text, bedrooms integer,
  monthly_rent integer, deposit integer, minimum_nights integer,
  object_path text, alt_text text
) language sql stable security invoker set search_path = '' as $$
  select l.slug, l.name, l.neighborhood, l.bedrooms, l.monthly_rent,
         l.deposit, l.minimum_nights, cover.object_path, cover.alt_text
  from public.published_listings l
  left join lateral (
    select p.object_path, p.alt_text from public.published_photos p
    where p.slug = l.slug order by p.position limit 1
  ) cover on true
  where l.market_id = city_id
    and (budget is null or l.monthly_rent <= budget)
    and ((move_in is null and move_out is null) or (
      move_out - move_in >= l.minimum_nights and exists (
        select from public.published_windows w where w.slug = l.slug
          and w.start_date <= move_in and w.end_date >= move_out
      )
    ))
  order by l.monthly_rent, l.slug;
$$;
revoke all on function public.search_homes(text,date,date,numeric) from public;
grant execute on function public.search_homes(text,date,date,numeric) to anon, authenticated;
