## Habits project conventions

- Habits is free for everyone. Do not add premium gates, habit limits, payment processing, promo codes, or payment-related environment variables.
- The only payment-related UI is an optional PayPal.me tip link (`PAYPAL_ME_URL` in `src/lib/config.ts`). Tips do not unlock features and must not be tracked.
- Keep user-facing text in all five locale files (`de`, `en`, `fa`, `fr`, `ar`); preserve RTL behavior for Persian and Arabic.
- Statistics must retain the five trend periods and local period preference. Habit rates use only scheduled days from `created_at`; half-completed entries count as 50%.
- Existing Supabase payment/promo tables are legacy data. Do not drop them; the schema notes their unused status and removes the old habit-limit trigger.
- Account deletion must verify the caller's Supabase access token before using `SUPABASE_SECRET_KEY`, which is server-only. Keep public legal pages available without authentication and do not publish their placeholder contact details.
- The Impressum and privacy-policy pages are German templates; fill in `[NAME]`, `[ADRESSE]` and `[E-MAIL]` and review them before launch.
- Run `npm run lint` and `npm run build` after code changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
