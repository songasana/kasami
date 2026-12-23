# Kasami pilot data model

The [pilot migration](../supabase/migrations/20261221000000_pilot.sql) defines the local Supabase schema. The operator workspace uses Supabase. The renter homepage calls [search_homes](../supabase/migrations/20261221020000_renter_search.sql) anonymously. Local listings come from [seed.sql](../supabase/seed.sql).

## Relationships

Each host can have many listings. Each listing belongs to one host and one market, and can have multiple photos, availability windows and inquiries. Each inquiry records its intended host and can have multiple delivery attempts. Operators publish on behalf of hosts.

## Tables

Unless specified otherwise, each table has a UUID primary key named `id` and a `created_at` timestamp. Use timestamps with time zone for events and local calendar dates for stays. Fields are required unless marked optional. References below are foreign keys.

| Table | Fields and constraints |
| --- | --- |
| markets | Use the text market slug as primary key. Store city, country code, currency code and display locale. Allow only the country and currency pairs below. |
| operators | Use the Supabase Auth user ID as primary key referencing auth.users. Membership grants publishing access. Only administrators manage membership. |
| hosts | Display name and private contact email. A host can receive inquiries without an account. |
| listings | Host ID, market ID, unique text slug, name, neighborhood, bedrooms (integer ≥ 0, zero means studio), monthly rent (integer > 0), refundable deposit (integer ≥ 0), minimum nights (integer > 0), status (draft by default or published), optional last publisher ID referencing auth.users and optional last publication timestamp. Optional public fields include description, utilities, Wi-Fi and house rules. Amenities are a text array of up to 30 entries, empty by default. |
| listing_photos | Listing ID, unique storage object path, alt text and integer position ≥ 0. Positions are unique within a listing. Lowest position is the cover. |
| availability_windows | Listing ID, start date and exclusive end date. Require start before end. Prevent overlapping windows per listing and merge adjacent or overlapping windows in the draft-saving function. Unpublish before removing a window. |
| inquiries | Listing ID, intended host ID, renter name, private renter email, optional message, optional move-in and move-out dates, verification expiry and optional verified timestamp. Require both dates or neither and move-out after move-in. |
| delivery_attempts | Inquiry ID, positive attempt number, private recipient email, state, optional unique provider message ID, optional failure code and optional delivered timestamp. Make the inquiry and attempt number pair unique. |

Keep referenced listings and hosts while inquiries exist. Unpublish by returning a listing to draft. An inquiry does not reserve dates or change availability.

## Markets and money

| Market ID | City | Country | Currency | Locale |
| --- | --- | --- | --- | --- |
| kigali | Kigali | RW | RWF | en-RW |
| santo-domingo | Santo Domingo | DO | DOP | es-DO |
| santiago | Santiago | DO | DOP | es-DO |

Use whole units of the market currency for rent, deposit and budget, matching the starter. Derive currency from the market. Clear the budget when switching currencies. Compare budget to monthly rent alone. The move-in estimate adds the refundable deposit.

## Publishing and search

Only operators can edit or publish inventory. On publication, require a host with a contact email and at least one availability window. Record the operator and publication time. Keep these conditions valid while published.

Public search returns published listings in the selected market with monthly rent at or below the optional budget. With no dates, skip stay checks. With dates, require the entire stay to fit in one window and meet the minimum nights. Move-out may equal the window end. Index published listings by market and monthly rent, and windows by listing and date range.

Search returns display fields and the first photo by position, ordered by monthly rent and then slug. Keep internal UUID columns and host contact details out of search results.

## Database access

Renters can read markets and three read-only views, `published_listings`, `published_windows` and `published_photos`, joined by slug. The views run with owner privileges and explicitly filter published rows. Keep their column lists narrow. Storage checks the same photo paths on reads from the private bucket.

Operator membership permits inventory and host management. Inquiry and delivery writes require trusted server access. The database enforces field constraints and unique attempt numbers. The [inquiry migration](../supabase/migrations/20261222000000_verified_inquiries.sql) adds a private recipient snapshot and a unique verification token digest.

The read-only `operator_inquiries` view checks operator membership and shows listing, host display name, stay dates, timestamps and the latest attempt status. It excludes messages, email addresses and verification tokens.

## Verification and delivery

The local pilot uses Mailpit for both verification and delivery. Renters need no persistent profile.

1. The server checks publication and any supplied dates, resolves the host from the listing and creates an unverified inquiry. Bind the verification challenge to that inquiry and email. Changing the contact or request requires fresh verification.
2. Accept a valid, unexpired challenge once. In one transaction, set the verified timestamp and create the first queued attempt. Repeated callbacks must leave only one first attempt.
3. Before sending, recheck publication and dates. Confirm that the listing still has the same host and that the recipient email matches the host's current address. Stop on a mismatch and ask the renter to review the listing. Never silently redirect a pending inquiry to a new host.
4. The server includes the attempt ID in a Mailpit header and checks the captured message ID and recipient before marking delivery. For a future external provider, use the attempt ID as the provider idempotency key. Move from queued to accepted on provider acknowledgement. Mark delivered only on confirmed delivery and record its time. Record a definitive rejection or bounce as failed. Resolve uncertain outcomes before retrying. Automated retries are deferred. Future retries should create a new numbered attempt after a confirmed failure.

Restrict public reads to published inventory and its photos and windows. Protect photo objects as well as metadata when unpublishing. Keep hosts, inquiries and attempts private. Only trusted server logic can set verification and delivery fields. Use fictional contacts and a local delivery sink in development.

## Pilot checks

- A draft is absent from search. Publishing makes it visible and unpublishing removes it.
- A stay from January 1 to January 31 is 30 nights. It fits a window ending January 31 and a 30-night minimum. A 29-night stay or a stay spanning an availability gap fails.
- A budget equal to monthly rent matches even when the deposit raises the move-in estimate.
- An expired challenge sends nothing. Replaying a successful challenge creates no duplicate delivery. Confirm that only the selected listing's host receives the inquiry.
