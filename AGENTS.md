# Kasami

Kasami is a mobile-first web app for furnished monthly rentals in Rwanda and the Dominican Republic. Design and test the core flow on small screens first.

## Terminology

Use **host** in the UI, code and documentation for the person offering a rental. A host can be the property owner or an authorized property manager. An **operator** is a Kasami team member who publishes listings on behalf of hosts.

## First milestone

Prioritize the complete flow in this order.

1. An operator publishes a furnished rental listing.
2. A renter searches published listings by city, stay dates, and monthly budget in the city's currency.
3. Kasami verifies the inquiry and delivers it to the host for the selected listing.

When testing this flow, confirm that the correct host receives the verified inquiry. A successful form submission alone does not establish delivery.

## Business model

- Renters browse and inquire for free.
- After the pilot, hosts pay a flat annual listing fee.
- Renters and hosts arrange leases and rent payments directly. Keep lease execution and rent collection outside Kasami.

## Architecture and local development

- Keep the UI and server logic together in one Next.js and TypeScript repository.
- Local Supabase configuration, migrations and fictional seeds live in `supabase/`. Use Supabase Auth for operators and the private `listing-photos` bucket for photos. The operator workspace at `/operator` uses Supabase with the signed-in operator’s permissions. The renter homepage uses anonymous Supabase access and the `search_homes` function. Detail pages at `/homes/[slug]` read published data anonymously. Preserve city, dates and budget in search and detail URLs. Keep renter queries limited to published data. Unpublish before editing a published listing.
- Operators can monitor verification and delivery through the read-only `operator_inquiries` view. Keep raw inquiry records private.
- Consult the [pilot data model](docs/data-model.md) before changing inventory, search or inquiry handling. Keep it aligned with implementation decisions.
- Use `npm run seed:homes` for fictional listing details and generated covers after local Supabase setup. Keep passwords, access codes and host contact information out of public listing fields.
- Use fictional listings and contacts in local development. Route inquiry verification and host delivery through local Mailpit. Keep the Supabase secret key server-only. Require explicit verification before contacting a host and check the recipient against the original inquiry.

## Maintaining this file

Update this file in the same change whenever we make a lasting product or architecture decision. Distinguish planned services from implemented ones.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
