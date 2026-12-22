alter table public.inquiries
  add column verification_hash text unique,
  add column intended_email text;

create index inquiry_rate on public.inquiries (renter_email, created_at);

create function public.request_inquiry(
  listing_slug text, renter text, email_address text, note text,
  arrival date, departure date, challenge text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  home public.listings;
  recipient text;
begin
  perform pg_advisory_xact_lock(hashtextextended(email_address, 0));
  if (select count(*) from public.inquiries
      where renter_email = email_address and created_at > now() - interval '15 minutes') >= 5 then
    return jsonb_build_object('status','limited');
  end if;
  select * into home from public.listings where slug = listing_slug for share;
  if not found or not exists (
    select from public.search_homes(home.market_id, arrival, departure) where slug = home.slug
  ) then return jsonb_build_object('status','unavailable'); end if;
  select email into strict recipient from public.hosts where id = home.host_id;
  insert into public.inquiries (listing_id, host_id, intended_email, renter_name,
    renter_email, message, move_in, move_out, expires_at, verification_hash)
  values (home.id, home.host_id, recipient, renter, email_address, note,
    arrival, departure, now() + interval '15 minutes', challenge);
  return jsonb_build_object('status','created','listing',home.name);
end;
$$;

create function public.verify_inquiry(challenge text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  inquiry public.inquiries;
  home public.listings;
  attempt uuid;
begin
  select * into inquiry from public.inquiries
    where verification_hash = challenge for update;
  if not found or inquiry.expires_at <= clock_timestamp() then return null; end if;
  if inquiry.verified_at is not null then
    return jsonb_build_object('status','used');
  end if;
  select * into strict home from public.listings where id = inquiry.listing_id for share;
  if home.host_id <> inquiry.host_id or not exists (
    select from public.hosts where id = home.host_id and email = inquiry.intended_email for share
  ) or not exists (
    select from public.search_homes(home.market_id, inquiry.move_in, inquiry.move_out)
    where slug = home.slug
  ) then return jsonb_build_object('status','changed'); end if;
  update public.inquiries set verified_at = now() where id = inquiry.id;
  insert into public.delivery_attempts (inquiry_id, attempt_number, recipient_email)
    values (inquiry.id, 1, inquiry.intended_email) returning id into attempt;
  return jsonb_build_object('status','queued','attempt',attempt,'recipient',inquiry.intended_email,
    'listing',home.name,'slug',home.slug,'name',inquiry.renter_name,'email',inquiry.renter_email,
    'message',inquiry.message,'arrival',inquiry.move_in,'departure',inquiry.move_out);
end;
$$;

revoke all on function public.request_inquiry(text,text,text,text,date,date,text),
  public.verify_inquiry(text) from public, anon, authenticated;
grant execute on function public.request_inquiry(text,text,text,text,date,date,text),
  public.verify_inquiry(text) to service_role;
grant execute on function public.search_homes(text,date,date,numeric) to service_role;
