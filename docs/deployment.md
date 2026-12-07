# Deployment

Checked-in baseline: [Vercel configuration](../vercel.json) calls `npm run build` and serves `dist`. `SITE_VARIANT` accepts `lc`, `jc` and `hub` (default). `GOOGLE_SITE_VERIFICATION` is optional and public. Historical project setup and Supabase redirect guidance live in [BRAND-MIGRATION.md](BRAND-MIGRATION.md). Required deployment verification includes live branch mapping, environment scope, rewrite precedence, auth URLs and preview access. Historical setup instructions alone do not prove the Vercel dashboard state.

Server integrations use Supabase-managed Edge Function variables. Study the current function source for exact names, such as `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, provider API keys and private admin secrets. Keep provider and privileged credentials in the edge environment. Only public values may be bundled into the browser.

The pre-checkpoint Git reference is `2d0b1f5812725cf24d303b697c1952b01d6cceec`. Rebuilding that reference gives the earlier frontend artifacts. The checkpoint changes neither database schemas nor persisted formats. A later authorised rollback must verify static asset availability, variant metadata and service-worker compatibility before switching a deployment. The local build check is not a deployment.

GitHub recorded successful Vercel status checks for rollback revision `2d0b1f5` on all three projects ([StudyLC](https://vercel.com/smart-study4/studylc/2h1fuMAD9QQD6m6EJrwegsTz52As), [StudyJC](https://vercel.com/smart-study4/studyjc/FuMDcrurQ9DhWCbwCeeiMcunTEMb), [SpeedyStudy](https://vercel.com/smart-study4/study-website/82YGRC9TWEx9bRAzVQpdjSptDtpb)). Public HTTPS probes confirmed the three hosts and the two mobile brands. The check status does not establish which commit each production domain serves or its configured production branch.

## React preview configuration

`vercel.preview.json` installs the lockfile, builds `dist-preview/`, maps clean tool URLs and sets a noindex header. The legacy production projects use `vercel.json`. GitHub Actions attaches `study-react-previews` to successful development-branch runs. The archive has account-free `lc/` and `jc/` builds with the design system enabled. To serve an extracted build after `npm ci`, run `npm run preview -- --outDir /absolute/path/to/lc`.

Hosted preview requires a separate Vercel project without production domain aliases, inherited credentials or production Git deployments. Create or identify that project in the authorised team. From a clean checkout of the intended GitHub commit, verify the project and run the preview deployment using an authenticated Vercel CLI.

```sh
study_preview_project='your-isolated-preview-project'
study_preview_team='your-authorised-team'
vercel project inspect "$study_preview_project" --scope "$study_preview_team"
vercel deploy --project "$study_preview_project" --scope "$study_preview_team" \
  --local-config vercel.preview.json \
  --build-env SITE_VARIANT=lc --build-env STUDY_DESIGN_PREVIEW=1
```

Keep the preview project's `VITE_STUDY_STAGING_PUBLIC_KEY` unset for guest-only review. Use a separate preview project and `SITE_VARIANT=jc` if a persistent second brand is needed. Verify the generated URL serves `/`, `/design-system/`, `/mobile/` and the clean tool paths with the expected brand and noindex header, and confirm the staging-account panel is absent. Share the generated preview URL through the project's access controls. Local and CI builds are verified. No hosted React preview has been verified. [Vercel deployment and project selection](https://vercel.com/docs/cli/deploy) · [Local configuration and project targeting](https://vercel.com/docs/cli/global-options).
