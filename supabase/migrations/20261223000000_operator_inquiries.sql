-- The view owner can read private tables. Gate every row on the caller's membership.
create view public.operator_inquiries with (security_barrier = true) as
select i.id, i.created_at, l.name as listing, l.slug, h.display_name as host,
       i.move_in, i.move_out, i.verified_at, a.attempt_number, a.delivered_at,
       case when i.verified_at is null then
         case when i.expires_at <= now() then 'expired' else 'pending' end
       else coalesce(a.state, 'missing') end as status
from public.inquiries i
join public.listings l on l.id = i.listing_id
join public.hosts h on h.id = i.host_id
left join lateral (
  select state, attempt_number, delivered_at from public.delivery_attempts
  where inquiry_id = i.id order by attempt_number desc limit 1
) a on true
where exists (select from public.operators where id = (select auth.uid()));

revoke all on public.operator_inquiries from public, anon, authenticated;
grant select on public.operator_inquiries to authenticated;
