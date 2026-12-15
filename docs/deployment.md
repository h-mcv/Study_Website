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


## Reviewed React Git cutover (migration/parity-first)

The root Vercel configuration on the parity branch runs `node scripts/build-vercel-react.mjs`, serving `dist-hosted`. The branch is not production-ready merely because the files exist. The dispatcher refuses unreviewed production builds and preview builds that inherit release credentials. The normal Git path is intended to replace the old build only after approval; the separately verified Build Output API package remains an alternative reviewed deployment artifact.

| Setting | StudyLC | StudyJC | SpeedyStudy hub |
| --- | --- | --- | --- |
| SITE_VARIANT | lc | jc | hub |
| STUDY_REACT_RELEASE_MODE | approved | approved | approved |
| STUDY_REACT_RELEASE_APPROVAL | reviewed-react-cutover | reviewed-react-cutover | reviewed-react-cutover |
| STUDY_REACT_PRODUCTION_PUBLIC_KEY | Production Supabase publishable key | Production Supabase publishable key | Unset |

All settings in the table are **production-scope only**, configured directly in the correct Vercel projects after the reviewed acceptance decision. The system VERCEL_ENV must be production and VERCEL_GIT_COMMIT_REF must be main. Never use a secret/service-role key. Existing staging key remains preview-scoped; the hub uses no account credentials. Do not inherit staging credentials, synthetic keys, candidate flags or design-preview settings into production. Preserve the existing public Google verification value.

Before enabling the approval variables, verify the exact branch SHA and full CI, production domain assignments and rollback deployment IDs, live database/function compatibility, Vercel quota and user acceptance. A failed build must leave the previous production deployment serving. Validate the first approved deployment without alias assignment where possible and only then promote; because private account access is fenced to each canonical origin, perform a controlled post-switch account smoke and roll back promptly if necessary. Check both direct calculator aliases and private/noindex pages, public canonical metadata, the LC/JC route exclusions, real account sign-in and local/cloud draft recovery, and installed mobile identity and worker cache headers.

After the reviewed release, ordinary pushes to main can use the same React build path; retain rollback sources until the installed app and data migration are accepted. Do not enable automatic production promotion or bypass the review gate simply to work around a deployment quota. No production deployment has yet been performed from this branch.


### View the original-style parity builds locally when Vercel is unavailable

Use the **study-react-parity-previews** artifact from the exact successful parity-branch Actions run, not the design-development **study-react-previews** artifact or the synthetic production candidate. It contains the tested keyless hosted build for StudyLC, StudyJC and SpeedyStudy, exact route aliases and a loopback-only Python 3 preview launcher. Extract the complete ZIP, open Terminal in that folder, then run:

```sh
python3 serve-parity-preview.py lc
# In another terminal, for StudyJC:
python3 serve-parity-preview.py jc --port 8001
# Optional hub:
python3 serve-parity-preview.py hub --port 8002
```

Open the printed localhost address. It uses the original-style presentation for LC/JC, supports clean URLs and direct aliases, and is noindex/account-free. This does not certify actual hosted routing, sign-in or installed-device upgrades. Never upload the artifact as production. The separate staging-account and production-approval gates still apply.


## GitHub Pages backup

The `Deploy React to GitHub Pages` workflow builds the LC React workspace from `main`, uses the `/Study_Website/` base, generates directory-index routes and legacy aliases, verifies typechecking and real browser navigation, and publishes only `dist-pages/`. In repository **Settings → Pages → Build and deployment → Source**, select **GitHub Actions** (not Deploy from a branch). Then run the workflow on `main` or push a new commit. The previous Jekyll site is not the compiled application. The Pages build automatically opens a fictional x@x.com demo workspace in a separate local IndexedDB record (no real authentication; existing guest storage is untouched). It is intentionally guest-only, noindex and online-only on mobile: no Supabase credentials, production account-origin expansion, AI account requests, or root-scoped service worker are enabled. Sign in on the official Vercel host; browser-local storage on GitHub Pages is separate. StudyJC remains available on its official host. Verify deployment SHA via `pages-build.json` and the workflow's browser check.

University Tools uses a directory of independently addressable views at `/university-tools?view=...`; course and college deep links retain their prior query parameters. Written comparison pages use `?comparison=...` and an optional originating course. The 29 curated group documents are loaded separately from the course catalogue, retain sourced findings and verification gaps, and are linked only from primary/profiled course codes.
