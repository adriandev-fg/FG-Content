# Bravio panel

(Called FG Content until December 2026; the repo, the Vercel project, the `fgc_` tables and the `fgc_lang` cookie keep the old name.)

A portal where the Bravio team writes scripts for reels, posts, carousels and stories (Instagram, TikTok, Facebook) and each client reviews them: highlight words to comment, ask for changes, approve. Plus a publishing calendar. English by default, Polish with the switch.

Next.js 16 (App Router, `proxy.ts` instead of middleware) + Supabase (auth + Postgres) + Tiptap + Tailwind v4. Repo `adriandev-fg/FG-Content`, deployed on Vercel (team Fast Growth).

## Access model (read before adding a page)

- **Shared Supabase project with Meristoll** (`fg-sa1iv`). Every table here is prefixed `fgc_`; never touch Meristoll's tables, and never rely on Meristoll's `app_metadata.role`.
- Who may use the app is decided by `fgc_profiles` (`role` admin | client, `business_id` for a client). A Meristoll login without a profile here gets nothing (`lib/auth.ts`, also checked at sign-in in `app/actions/session.ts`).
- Row level security is on with **no policies**: the browser keys can't read anything. Every page loads data on the server with the secret key (`lib/supabase/admin.ts` `db()`), after `requireViewer()` / `requireAdmin()`. Every read goes through `lib/data.ts`, which scopes by viewer: a client gets only their business and never a draft. Every server action checks the viewer again (`actionViewer`). Keep both rules for anything new.
- Admin-only pages call `requireAdmin()` (a client gets a 404).
- No emails: Supabase Auth's site URL belongs to Meristoll. Admins create logins with a password they hand over (`/users`, or a business page); users change it under Account.

## Layout

- `app/(app)/`: signed-in pages with the shell (`shell.tsx`: neutral sidebar with the red logo field on desktop, red logo bar and bottom tabs on a phone). Overview `/`, Content `/content` (+ `/content/new`, `/content/[id]`), Calendar `/calendar`, Businesses `/businesses` (+ `[id]`), Users `/users`, Account `/account`.
- `/content/[id]`: the team gets `editor.tsx` (Tiptap, details, links to graphics, status buttons; explicit save, Cmd/Ctrl+S, stale-tab protection via `updated_at`); a client gets `review.tsx` (read-only, select text → Comment, Approve / Ask for changes). An admin can preview the client's view with `?view=client`.
- Comment threads are anchored by quote + context in the plain text (`lib/content/anchor.ts`, `doc-text.ts`), so they survive edits; ported from Meristoll's blog review. Highlights: `lib/content/extensions.ts`, `app/_ui/review/`.
- `/profiles` (+ `[id]` per business, admin only): follower counts of the social profiles. In code a social profile is a "channel" (`fgc_channels`, one row a day in `fgc_channel_stats`), because `fgc_profiles` are the app's users. A client sees only their own, read-only.
  - Followers only, all four networks through paid Apify actors (`lib/channels/fetch.ts`, prices and inputs in `ACTORS`), one run per network. **No profiles of a network means no run**, and a profile is checked at most once a day (`refresh.ts`): on the day it is added, then by the cron. No refresh button on purpose. Counts can also be typed in by hand.
  - Daily cron: `vercel.json` -> `/api/cron/channels`, needs `CRON_SECRET`. Counting needs `APIFY_API_TOKEN` (this project's own).
- Statuses (`lib/content/status.ts`, tested): draft (team only) → in_review → approved → published, with changes_requested whenever the client comments or asks for changes. New text on an approved piece sends it back to the client.
- Content templates per format (Hook / Script / Caption / Hashtags, carousel slides...) live in the copy files (`templates`).
- i18n: `lib/i18n/en.ts` defines the shape, `pl.ts` must match (typecheck fails otherwise). Language = `fgc_lang` cookie (set at sign-in from the profile and by the switch), default English. Server: `getI18n()`; client components: `useI18n()`.
- Design: the Bravio brand book, direction 2 "Pomidor", as on the `/v1-1` website (`../FG website/clients/bravio`). Tokens in `app/globals.css`: white, black, warm neutrals, tomato, pink; square corners, no shadows, few frames (lists and tables sit on the page with one black rule on top); Archivo, expanded (`font-display`) for headlines, big numbers and the logo (`app/_ui/logo.tsx`). The book says red in a dashboard is only for the logo (red also means error), so `brand` appears only in the logo field and on the sign-in poster; inside, pink is only for commented words and for the count of work that waits for the viewer. A status is a small colored square plus plain words (`StatusBadge`), never a filled chip. Never hardcode a hex in a component. Status colours only for status.

## Rules

- Copy: plain and specific, no em dashes, no buzzwords (FG `website-copy` skill). Every string in both languages.
- Never invent client names or numbers in seed data or copy.
- Schema changes: a new file in `supabase/migrations/`, run by hand in the Supabase SQL editor. Keep it `fgc_`-prefixed, RLS on, no policies.
- Before saying something works: `npm run typecheck`, `npm test`, `npm run build`, and look at the pages.

## Commands

```sh
npm run dev
npm run typecheck && npm test && npm run build
npm run admin -- you@example.com [password] [name]   # make an email a Bravio panel admin
```
