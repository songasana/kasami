# Kasami

Kasami is a mobile-first web app for furnished monthly rentals. This local starter uses fictional listings in Kigali, Santo Domingo, and Santiago.

The [pilot data model](docs/data-model.md) describes the proposed Supabase tables, search rules and inquiry delivery flow.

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

The starter runs with sample data and requires no environment variables or external accounts.
