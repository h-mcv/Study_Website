# Deployment

Checked-in baseline: [Vercel configuration](../vercel.json) calls `npm run build` and serves `dist`. `SITE_VARIANT` accepts `lc`, `jc` and `hub` (default). `GOOGLE_SITE_VERIFICATION` is optional and public. Historical project setup and Supabase redirect guidance live in [BRAND-MIGRATION.md](BRAND-MIGRATION.md). Required deployment verification includes live branch mapping, environment scope, rewrite precedence, auth URLs and preview access. Historical setup instructions alone do not prove the Vercel dashboard state.

Server integrations use Supabase-managed Edge Function variables. Study the current function source for exact names, such as `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, provider API keys and private admin secrets. Keep provider and privileged credentials in the edge environment. Only public values may be bundled into the browser.

The pre-checkpoint Git reference is `2d0b1f5812725cf24d303b697c1952b01d6cceec`. Rebuilding that reference gives the earlier frontend artifacts. The checkpoint changes neither database schemas nor persisted formats. A later authorised rollback must verify static asset availability, variant metadata and service-worker compatibility before switching a deployment. The local build check is not a deployment.

GitHub recorded successful Vercel status checks for rollback revision `2d0b1f5` on all three projects ([StudyLC](https://vercel.com/smart-study4/studylc/2h1fuMAD9QQD6m6EJrwegsTz52As), [StudyJC](https://vercel.com/smart-study4/studyjc/FuMDcrurQ9DhWCbwCeeiMcunTEMb), [SpeedyStudy](https://vercel.com/smart-study4/study-website/82YGRC9TWEx9bRAzVQpdjSptDtpb)). Public HTTPS probes confirmed the three hosts and the two mobile brands. The check status does not establish which commit each production domain serves or its configured production branch.

## React preview configuration

`vercel.preview.json` is an alternative config for a separate, authorised development project. It installs the lockfile, builds `dist-preview/` with the selected `SITE_VARIANT`, and sets a noindex header. Use it through Vercel's `--local-config` option only against an isolated preview project. Existing `vercel.json` settings still select the legacy build and `dist/`. The preview has no authentication or production data dependencies. Local serving is verified. A remote Vercel deployment remains untested. [Vercel CLI local configuration](https://vercel.com/docs/cli/global-options#local-config).
