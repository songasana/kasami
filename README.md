# Kasami

Kasami is a mobile-first web app for furnished monthly rentals. This local starter uses fictional listings in Kigali, Santo Domingo, and Santiago.

The [pilot data model](docs/data-model.md) describes the Supabase tables, search rules and inquiry delivery flow.

## Run locally

Use Node.js 22 or later, npm and Docker. Start Docker, then run these commands from the project directory.

```sh
npm ci
npx supabase start
npx supabase migration up
```

Copy the variable names from `.env.example` into `.env.local`. Use the local API URL, publishable key and server-only secret key from `npx supabase status`. Set `KASAMI_ORIGIN` to the local Next.js origin without a trailing slash. Run `npm run seed:homes` after local setup or a database reset. It adds fictional property details and AI-generated WebP covers from `supabase/fixtures/` to the four seed listings. It skips homes with existing details when adding text and skips existing galleries when adding photos. It preserves publication status.

Run `npm run dev` and open http://localhost:3000. Search by city, an optional move-in and move-out date, and a monthly budget in the city's currency. Select a listing name or cover to open its detail page. Browse photos by swiping, using the arrow buttons or pressing the arrow keys when a gallery button has focus. Review availability and move-in costs, contact the host or return to your filtered results.

```sh
npm run typecheck
npm run build
```

The renter homepage searches published inventory anonymously. It requires local Supabase and no renter account.

## Local Supabase

Run the SQL checks with a PostgreSQL client against the seeded local stack.

```sh
psql -X -v ON_ERROR_STOP=1 postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/tests/pilot.sql
```

A fresh stack applies migrations and seeds two fictional hosts and four published listings. The checks expect this seed state and roll back their changes. To rebuild an existing local database, `npx supabase db reset --local` **deletes local database changes** and reapplies migrations and seeds. Stop services with `npx supabase stop`.

## Operator workspace

Open [local Supabase Studio](http://127.0.0.1:54323/project/default).

For operator development, create a fictional user in local Studio under Authentication, then use the local SQL editor to add that user's UUID to `public.operators`. The seed creates no login credentials. Keep service credentials out of client code.

Sign in at [the operator workspace](http://localhost:3000/operator). Save a draft with an existing or new host, add photos and publish. To change published details, unpublish first. The first remaining photo is the cover. Run a new search or reload the homepage to see publication changes.

Select **Inquiries** from the operator listing screen to filter by verification or delivery status. Use **Refresh** to check for updates. The dashboard is read-only.

## Test verified inquiries locally

1. On the homepage, select **Contact host** on a fictional listing. Enter a fictional name and an address such as `renter@example.invalid`.
2. Open [Mailpit](http://127.0.0.1:54324), find the renter email and open its 15-minute link. Select **Verify and contact host**.
3. Check the second message in Mailpit. For the seeded Garden apartment the recipient is `garden@example.invalid`. Verify the renter email, dates and message. Reopening and confirming the same link must not send another message.
4. Inspect `inquiries` and `delivery_attempts` in local Studio. A delivered record confirms capture in Mailpit only.

This build uses local Supabase and Mailpit exclusively for inquiries. No external emails are sent. Before public deployment, configure a transactional email provider with delivery callbacks, abuse controls and recovery for interrupted sends.
