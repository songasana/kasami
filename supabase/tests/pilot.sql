-- Run with psql against a freshly seeded local stack.
begin;
-- Operators may have unpublished a fixture. Restore its test state only until rollback.
update public.listings set status = 'published'
where slug in ('kimihurura','remera','gazcue','los-jardines') and status = 'draft';
insert into auth.users (id) values ('20000000-0000-4000-8000-000000000001');
insert into public.operators (id) values ('20000000-0000-4000-8000-000000000001');
insert into public.listing_photos (listing_id,object_path,alt_text,position)
select id,'garden.webp','Garden',99999 from public.listings where slug = 'kimihurura';
insert into storage.objects (bucket_id,name) values ('listing-photos','garden.webp');

set local role anon;
do $$
begin
  assert (select count(*) from public.published_listings where slug in ('kimihurura','remera','gazcue','los-jardines')) = 4;
  assert (select count(*) from storage.objects where name = 'garden.webp') = 1;
  assert not has_table_privilege('public.hosts','select');
  assert not has_table_privilege('public.published_listings','update');
  assert not has_table_privilege('public.inquiries','insert');
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000002';
do $$
begin
  assert not exists (select from public.hosts);
  assert not exists (select from public.listings);
  assert not has_table_privilege('public.operators','insert');
  assert not has_table_privilege('public.delivery_attempts','select');
  update public.listings set status = 'draft';
  assert not found;
end;
$$;

set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
do $$
declare
  garden uuid;
begin
  select id into strict garden from public.listings where slug = 'kimihurura';
  begin
    insert into public.availability_windows (listing_id,start_date,end_date)
      values (garden,'2027-01-01','2027-03-01');
    raise exception 'Overlap accepted';
  exception when exclusion_violation then null;
  end;
  update public.listings set status = 'draft' where id = garden;
  delete from public.availability_windows where listing_id = garden;
  begin
    update public.listings set status = 'published' where id = garden;
    assert false, 'Published without dates';
  exception when raise_exception then
    assert sqlerrm = 'Add availability before publishing';
  end;
  insert into public.availability_windows (listing_id,start_date,end_date)
    values (garden,'2027-01-01','2027-03-01');
  update public.listings set status = 'published' where id = garden;
  assert exists (select from public.listings where id = garden and published_by = auth.uid());
  update public.listings set status = 'draft' where id = garden;
end;
$$;

set local role anon;
do $$
begin
  assert (select count(*) from public.published_listings where slug in ('kimihurura','remera','gazcue','los-jardines')) = 3;
  assert not exists (select from public.published_windows where slug = 'kimihurura');
  assert not exists (select from public.published_photos where slug = 'kimihurura');
  assert not exists (select from storage.objects where name = 'garden.webp');
end;
$$;
rollback;

-- Draft saves run under the operator's own permissions.
begin;
insert into auth.users (id) values ('20000000-0000-4000-8000-000000000001');
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
begin
  begin
    perform public.save_listing_draft(null, '{}', '[]');
    assert false, 'Non-operator saved a draft';
  exception when raise_exception then
    assert sqlerrm = 'Operator access required';
  end;
end;
$$;
reset role;
insert into public.operators (id) values ('20000000-0000-4000-8000-000000000001');
set local role authenticated;
do $$
declare
  draft uuid;
  details jsonb := '{"name":"Test","slug":"test-draft","market_id":"kigali",
    "host_name":"Test host","email":"test@example.invalid","neighborhood":"Test",
    "description":"Sunny flat","amenities":["Desk","Kitchen"],"utilities":"Water included",
    "wifi":"Fibre","house_rules":"No parties","bedrooms":0,"monthly_rent":100,"deposit":50,"minimum_nights":30}';
  periods jsonb := '[{"start_date":"2027-01-01","end_date":"2027-02-01"},
                     {"start_date":"2027-02-01","end_date":"2027-03-01"}]';
begin
  draft := public.save_listing_draft(null, details, periods);
  assert (select count(*) from public.availability_windows where listing_id = draft) = 1;
  assert not exists (select from public.published_listings where slug = 'test-draft');
  select details || jsonb_build_object('host_id',host_id,'monthly_rent',200)
    into details from public.listings where id = draft;
  perform public.save_listing_draft(draft, details, periods);
  assert (select monthly_rent from public.listings where id = draft) = 200;
  assert (select count(*) from public.hosts where email = 'test@example.invalid') = 1;
  update public.listings set status = 'published' where id = draft;
  assert exists (select from public.published_listings where slug = 'test-draft'
    and description = 'Sunny flat' and amenities = array['Desk','Kitchen']
    and utilities = 'Water included' and wifi = 'Fibre' and house_rules = 'No parties');
  begin
    perform public.save_listing_draft(draft, details, periods);
    assert false, 'Published listing edited';
  exception when raise_exception then
    assert sqlerrm = 'Draft unavailable. Reload your listings.';
  end;
end;
$$;
rollback;

-- Anonymous search must fit one continuous window and honor the monthly budget.
begin;
update public.listings set status = 'draft' where slug = 'kimihurura';
delete from public.availability_windows where listing_id =
  (select id from public.listings where slug = 'kimihurura');
insert into public.availability_windows (listing_id, start_date, end_date)
select id, d, d + 30 from public.listings
cross join (values (date '2027-01-01'), (date '2027-03-01')) dates(d)
where slug = 'kimihurura';
set local role anon;
do $$
begin
  assert not exists (select from public.search_homes('kigali', budget => 700000) where slug = 'kimihurura');
end;
$$;
reset role;
update public.listings set status = 'published' where slug = 'kimihurura';
set local role anon;
do $$
begin
  assert (select count(*) from public.search_homes('kigali') where slug in ('kimihurura','remera','gazcue','los-jardines')) = 2;
  assert (select slug from public.search_homes('santiago') where slug in ('kimihurura','remera','gazcue','los-jardines')) = 'los-jardines';
  assert (select count(*) from public.search_homes('kigali','2027-03-01','2027-03-31',700000) where slug = 'kimihurura') = 1;
  assert not exists (select from public.search_homes('kigali','2027-01-01','2027-01-30') where slug = 'kimihurura');
  assert not exists (select from public.search_homes('kigali','2027-01-01','2027-03-31',700000) where slug = 'kimihurura');
  assert not exists (select from public.search_homes('kigali', budget => 699999) where slug = 'kimihurura');
end;
$$;
rollback;

-- Private inquiry creation, expiry, routing checks and single-use verification.
begin;
update public.listings set status = 'published' where slug = 'kimihurura';
do $$
begin
  assert not has_function_privilege('anon','public.verify_inquiry(text)','execute');
  assert not has_function_privilege('authenticated',
    'public.request_inquiry(text,text,text,text,date,date,text)','execute');
end;
$$;
set local role service_role;
do $$
declare
  result jsonb;
  token text;
begin
  result := public.request_inquiry('kimihurura','Test','test@example.invalid',null,
    '2027-01-01','2027-01-10','short-stay');
  assert result->>'status' = 'unavailable';
  foreach token in array array['expired','valid','changed'] loop
    result := public.request_inquiry('kimihurura','Test','test@example.invalid',null,
      '2027-01-01','2027-01-31',token);
    assert result->>'status' = 'created';
  end loop;
  update public.inquiries set created_at = now() - interval '1 hour',
    expires_at = now() - interval '1 minute' where verification_hash = 'expired';
  assert public.verify_inquiry('expired') is null;
  assert public.verify_inquiry('unknown') is null;
  result := public.verify_inquiry('valid');
  assert result->>'status' = 'queued';
  assert result->>'recipient' = 'garden@example.invalid';
  assert public.verify_inquiry('valid')->>'status' = 'used';
  update public.hosts set email = 'other@example.invalid' where email = 'garden@example.invalid';
  assert public.verify_inquiry('changed')->>'status' = 'changed';
  update public.listings set status = 'draft' where slug = 'kimihurura';
  update public.hosts set email = 'garden@example.invalid' where email = 'other@example.invalid';
  assert public.verify_inquiry('changed')->>'status' = 'changed';
  assert (select count(*) from public.delivery_attempts a join public.inquiries i
          on i.id = a.inquiry_id where i.verification_hash in ('valid','expired','changed')) = 1;
end;
$$;
reset role;
insert into auth.users (id) values ('20000000-0000-4000-8000-000000000001');
insert into public.operators (id) values ('20000000-0000-4000-8000-000000000001');
insert into public.delivery_attempts (inquiry_id, attempt_number, recipient_email, state)
select id, 2, intended_email, 'failed' from public.inquiries where verification_hash = 'valid';
select set_config('test.inquiry', id::text, true) from public.inquiries where verification_hash = 'valid';
set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000002';
do $$
begin
  assert not has_table_privilege('anon','public.operator_inquiries','select');
  assert not exists (select from public.operator_inquiries);
  assert not has_table_privilege('public.operator_inquiries','update');
end;
$$;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
do $$
begin
  assert (select status from public.operator_inquiries where id = current_setting('test.inquiry')::uuid) = 'failed';
  assert not has_table_privilege('public.inquiries','select');
  assert not exists (select from information_schema.columns where table_name = 'operator_inquiries'
    and column_name in ('renter_email','message','verification_hash','intended_email','recipient_email'));
end;
$$;
rollback;
