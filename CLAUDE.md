# Synapse: operating manual

League of Legends draft practice (Cloud9 × JetBrains hackathon, 2026), rebuilt for the Kitchen Labs
web release on 2026-09-29. Next 16.3.6, React 19, Tailwind v4, KL Web 1.0.1, zustand, vitest,
Playwright. Live: https://synapse-henna-eight.vercel.app (Vercel project `synapse`, scope
`arvindviveks-projects`, deploys from `main` of ArvindVivek/synapse).

## Status (true as of 2026-10-20)

- Every page and API route runs on bundled fixtures (`lib/fixtures/*.json`); no database.
- Gate: `npm run gate` = kit check, typecheck, eslint 0 warnings, vitest, build, leak-check
  (secrets + AI vendor/model names in client output).
- E2E: `npm run build && npm run e2e` (production server on port 3563, TZ=UTC, browser in
  America/Los_Angeles, phone + desktop, both AI keys blanked so no test spends money).
- AI report: Claude first (`claude-haiku-5-5`), OpenAI (`gpt-5.4-mini`) fallback, then the
  code-written report, all through `@arvindvivek/kl-web/ai` (the shared kit). Unit-tested with stubbed replies
  from both services. Live check 2026-10-20 on production (deploy `dpl_BSFeBGsGS1rtwYFMiEzNW6d4rhnW`):
  `e2e/ai-live.spec.ts` passed in 7.1 s, log `[ai] provider: anthropic label=draft-report
  model=claude-haiku-5-5 in=1062 out=634 ms=6517`.
- **No real AI calls in tests (owner rule, 2026-09-29).** `vitest.setup.ts` makes any unstubbed
  call to api.anthropic.com or api.openai.com throw (pinned by `lib/ai/no-real-calls.test.ts`); Playwright blanks both keys
  for its server. The only spending check is opt-in, run once when credits are back:
  `E2E_LIVE_AI=1 E2E_BASE_URL=https://synapse-henna-eight.vercel.app npx playwright test e2e/ai-live.spec.ts --project=desktop`
  (one call; passes when `report.source` is "ai"; the runtime log then shows
  `[ai] provider: anthropic label=draft-report`). No evals or model comparisons.

## Map

| Where | What |
|---|---|
| `lib/draft/draft.ts` | the rules: pure state machine (apply, check, undo for scrim, fearless next game). Turn and phase are derived from bans/picks, never stored |
| `lib/draft/store.ts` | zustand + persist: drafts and reports in localStorage (`synapse-drafts`, 20 most recent) |
| `lib/engine/*` | pure functions on the fixtures: `recommend` (picks/bans), `projectWinRate`/`forSide`, `predictPicks`, `opponentMove` (seeded by draft id + turn), `assignRoles`, `draftFacts`/`fallbackReport` |
| `lib/ai/draft-report.ts` | the one AI call (server only): cache, per-IP limit, 15-minute pause on quota/key errors, no retries |
| `lib/api/draft-input.ts` | routes are stateless: callers send the draft; it's replayed through the rules |
| `components/synapse/*` | the UI; `DraftScreen` wires it. Advice and win chance are computed in the browser (instant); the report goes to the API |
| `scripts/build-fixtures.mjs` | regenerates `teams.json` (fictional teams, seeded) |
| `docs/` | `PRIVACY.md`, `SUPPORT.md` (shown at `/privacy` and `/support`), `CREDITS.md`, `marketing/` |

API (all JSON, stateless): `POST /api/draft`, `GET /api/draft/:id`, `POST /api/draft/:id/action`,
`GET|POST /api/draft/:id/recommendations`, `GET /api/draft/:id/winrate`,
`GET /api/draft/:id/predictions`, `POST /api/draft/:id/report`, `GET /api/teams`,
`GET /api/analytics/players/:playerId`. The UI uses only the report route; the rest are the public
API over the same pure functions and are covered by `e2e/api.spec.ts`.

## Rules for this repo

- **Riot IP:** only Data Dragon champion icons (bundled, v14.24.1) under the Legal Jibber Jabber
  policy. The notice is in every footer and the About section (`RIOT_NOTICE` in `lib/site.ts`). No
  Riot, league or team logos, no player photos. Teams are three-letter badges.
- **Sample data only:** teams and players are fictional. Never attach invented stats to real players
  or teams.
- **Never name the AI vendor or model to users** (owner rule 2026-10-02): UI, error JSON, README
  intro, `docs/PRIVACY.md` and `docs/SUPPORT.md` say "AI" or "a third-party AI service". Server
  code, env names and these manuals may name it. `scripts/leak-check.mjs` (in the gate) fails if
  `.next/static` or a prerendered `.next/server/app/**/*.html` page matches `/openai|gpt-|anthropic|claude/i`.
- **No recurring AI cost:** the report is written only when someone taps the button. Nothing
  scheduled. Tokens (measured 2026-09-29): system prompt 262 chars (~65 tokens), facts 464 chars
  (~120 tokens), strict schema 1,068 chars (~250 tokens), so ~450 tokens in; answer ~400 tokens,
  `max_completion_tokens` 1,600 to leave room for low-effort reasoning. Cached per finished draft.
- Shared parts come from `@arvindvivek/kl-web`. Never copy or edit them here; change them in
  `kitchenlabs-kit` and run `node scripts/release-web.mjs patch` there. `styles/theme.css` and `lib/site.ts` are ours.
- Heavy commands go through `kitchenlabs-kit/scripts/kl-slot.sh`. Deploys: push `main` with the
  author `Arvind Vivekanandan <18371231+ArvindVivek@users.noreply.github.com>`, then
  `vercel inspect <url> --wait`. Don't poll the live site.

## Env

| Name | Where | Why |
|---|---|---|
| `ANTHROPIC_API_KEY` | Vercel production + preview (sensitive), `.env.local` | AI report, tried first |
| `OPENAI_API_KEY` | Vercel production + preview (sensitive), `.env.local` | AI report fallback. Neither key = code-written reports |

These two are the only Vercel variables. The five dead since the Supabase instance was deleted
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`DATABASE_URL`, `GRID_API_KEY`) were removed from Vercel on 2026-10-02.

## Gotchas (with causes)

- **Three e2e failures on 2026-12-23 (fearless twice, scrim) were a full disk**, not the app: every one ended in
  `ENOSPC: no space left on device` while Playwright wrote its trace. Look at free space before looking for a bug.
- **Win chance used to depend on pick order.** The old projector added picks one at a time and some
  bonuses only counted for the later champion of a pair (live: Orianna,Sejuani vs Sejuani,Orianna
  gave synergies 0.05 vs 0.09). Now computed from the final teams; pinned in `winrate.test.ts`.
- **Red players saw blue's breakdown.** The old hook flipped only the side advantage for red.
  `forSide` flips every part; pinned in `winrate.test.ts`.
- **Don't render a panel twice for phone and desktop.** Hidden duplicates doubled test ids and
  screen-reader content; `useWide` renders one layout.
- **`vercel link` appends `VERCEL_OIDC_TOKEN` to `.env.local`.** Remove it; the app doesn't use it.
- **JSX text doesn't read `·` escapes.** Write the character or use `{"·"}`.

## Kit requests

- `PageShell`: a footer-note slot (Synapse needs the Riot notice there, so it has its own `AppShell`).
- `@arvindvivek/kl-web/ai`: map `insufficient_quota` to its own code (already queued for 1.0.2); Synapse detects
  it from the error detail for now.

## Owner sweep (2026-10-02)
- KL Web 1.0.3 (now 1.1.6). The studio credit is "© 2026 Kitchen Labs" (`COPYRIGHT`), never "Made by"; e2e
  matches `/© \d{4} Kitchen Labs/` so the year can roll over. No email address anywhere in the app
  or its docs: `docs/PRIVACY.md` and `docs/SUPPORT.md` link https://kitchenlabs-one.vercel.app/contact.
- Minimal scrolling (owner rule): the "Start the draft" row on `/draft/new` is `sticky bottom-0`
  (every choice has a default; the button used to sit at y=899 on a laptop and y=1755 on a phone).
  Pinned by "setup fits at WxH" in `e2e/pages.spec.ts`. The draft board already fits.
- **The setup page scrolled sideways on phones** (481px on a 430px screen): a `<fieldset>`'s default
  min-width is its content, and so is an implicit grid column, so the team cards' one-line
  (`truncate`) player lists set the width. Fieldsets are `min-w-0`, the team grid is
  `grid-cols-[minmax(0,1fr)]`; the same e2e checks scrollWidth.

## Privacy and support pages (2026-12-23)
- This site has its own `/privacy` and `/support`: `docs/PRIVACY.md` and `docs/SUPPORT.md`, rendered at build time by
  `lib/legal.ts`. Edit those files and deploy. The Kitchen Labs studio site no longer lists this project or hosts
  its legal pages (owner), so never use the kit's `privacyUrl`/`supportUrl` here.
