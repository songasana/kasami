-- Local fixtures only. No Auth identities or external mailboxes.
insert into public.hosts (id, display_name, email) values
  ('10000000-0000-4000-8000-000000000001','Garden Rentals','garden@example.invalid'),
  ('10000000-0000-4000-8000-000000000002','Courtyard Rentals','courtyard@example.invalid');

insert into public.listings
  (host_id, market_id, slug, name, neighborhood, bedrooms, monthly_rent, deposit, minimum_nights)
values
  ('10000000-0000-4000-8000-000000000001','kigali','kimihurura','Garden apartment','Kimihurura',1,700000,350000,30),
  ('10000000-0000-4000-8000-000000000001','kigali','remera','Two-bedroom home','Remera',2,950000,475000,60),
  ('10000000-0000-4000-8000-000000000002','santo-domingo','gazcue','Balcony studio','Gazcue',0,39000,19500,30),
  ('10000000-0000-4000-8000-000000000002','santiago','los-jardines','Courtyard apartment','Los Jardines',1,32000,16000,30);

insert into public.availability_windows (listing_id, start_date, end_date)
select id, '2026-01-01', '2028-01-01' from public.listings
where slug in ('kimihurura','remera','gazcue','los-jardines');

update public.listings set status = 'published'
where slug in ('kimihurura','remera','gazcue','los-jardines');
