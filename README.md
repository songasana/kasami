# Kasami

Kasami is a mobile-first web app for furnished monthly rentals. This local starter uses fictional listings in Kigali, Santo Domingo, and Santiago.

The [pilot data model](docs/data-model.md) describes the Supabase tables, search rules and inquiry delivery flow.

## Run locally

Use Node.js 20.9 or later and npm. From the project directory:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Search by city, an optional move-in and move-out date, and a monthly budget in the city's currency. Open the move-in estimate on a listing to see the first month and deposit.

```sh
npm run typecheck
npm run build
```

The renter homepage runs with sample data and requires no environment variables or external accounts.

## Local Supabase

Run Docker and install dependencies with `npm ci`. The CLI is included in the project. From the repository root, start the local stack and run the SQL checks with a PostgreSQL client.

```sh
npx supabase start
psql -X -v ON_ERROR_STOP=1 postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/tests/pilot.sql
```

A fresh stack applies migrations and seeds two fictional hosts and four published listings. The checks expect this seed state and roll back their changes. To rebuild an existing local database, `npx supabase db reset --local` **deletes local database changes** and reapplies migrations and seeds. Stop services with `npx supabase stop`.

## Operator workspace

For an existing local stack, run `npx supabase migration up`. Copy the two variable names from `.env.example` into `.env.local` and use the local API URL and publishable key from `npx supabase status`. Restart `npm run dev` after changing these values.

Open [local Supabase Studio](http://127.0.0.1:54323/project/default).

For operator development, create a fictional user in local Studio under Authentication, then use the local SQL editor to add that user's UUID to `public.operators`. The seed creates no login credentials. Keep service credentials out of client code.

Sign in at [the operator workspace](http://localhost:3000/operator). Save a draft with an existing or new host, add photos and publish. To change published details, unpublish first. The first remaining photo is the cover. Publishing updates the Supabase public views. The renter homepage still uses local fixtures.
