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

Copy the variable names from `.env.example` into `.env.local`. Use the local API URL and publishable key from `npx supabase status`. Run `npm run dev` and open http://localhost:3000. Search by city, an optional move-in and move-out date, and a monthly budget in the city's currency. Open the move-in estimate on a listing to see the first month and deposit.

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
