# StudyLC / StudyJC deployment setup

The application remains in the root `index.html`. This build step creates three static outputs from the same repository:

- `SITE_VARIANT=lc` builds StudyLC.
- `SITE_VARIANT=jc` builds StudyJC.
- `SITE_VARIANT=hub` builds the SpeedyStudy chooser page.

The repository's `vercel.json` sets `npm run build` as the build command and `dist` as the output directory. The default variant is `hub`, so the existing SpeedyStudy project becomes the chooser page when the migration is merged. The two new projects must set their own variant explicitly.

## Vercel projects

Keep the existing SpeedyStudy Vercel project for `speedystudy.vercel.app`. Create two additional Vercel projects from the same GitHub repository:

| Project | Production domain | Environment variable |
| --- | --- | --- |
| SpeedyStudy (existing) | `speedystudy.vercel.app` | Defaults to `SITE_VARIANT=hub` |
| StudyLC (new) | `studylc.vercel.app` | `SITE_VARIANT=lc` |
| StudyJC (new) | `studyjc.vercel.app` | `SITE_VARIANT=jc` |

For each new project, use the repository root as the Root Directory and Framework Preset `Other`. Set `SITE_VARIANT` for both Production and Preview. Do not configure different Supabase projects.

### Safe deployment sequence

1. Create the StudyLC and StudyJC Vercel projects from branch `brand-migration` initially. Set their respective `SITE_VARIANT` variables and let each project deploy to its temporary Vercel project URL.
2. Add the two new domains to Supabase Auth's allowed redirect URLs (below).
3. Once both projects have successful deployments, remove `studylc.vercel.app` and `studyjc.vercel.app` from the existing SpeedyStudy project, then attach each domain to its matching new project. Leave `speedystudy.vercel.app` on the existing project.
4. Test both sites on their real domains, especially sign-in and saved data.
5. Merge the migration pull request into `main`. The existing SpeedyStudy project will then build the hub. Change the StudyLC and StudyJC projects' Production Branch from `brand-migration` to `main` so future updates deploy to both.
6. Keep the existing SpeedyStudy project on `main`; it will use the default hub variant.

For StudyLC and StudyJC, optionally set `GOOGLE_SITE_VERIFICATION` to the verification token generated for that exact Search Console property. Do not reuse the existing SpeedyStudy token.

Production deployments for the new projects are triggered by commits pushed to the `brand-migration` branch until the migration is merged and the projects are switched to `main`.

## Supabase Auth

Keep the existing Supabase project and data. In Authentication URL Configuration, retain the existing SpeedyStudy URL and add both new production domains to the allowed redirect URLs:

- `https://studylc.vercel.app/**`
- `https://studyjc.vercel.app/**`
- `https://speedystudy.vercel.app/**`

Keep the existing Supabase Auth callback URL configured with Google. The app builds its OAuth and email-confirmation return URLs from the current origin, so the two new domains should return users to the site they started on.

## Google Search Console

- Keep the existing SpeedyStudy property and its verification tag on the hub.
- Create separate URL-prefix properties for StudyLC and StudyJC.
- Put each new property's verification token in that Vercel project's `GOOGLE_SITE_VERIFICATION` environment variable.
- Submit `https://studylc.vercel.app/sitemap.xml` to StudyLC's property and `https://studyjc.vercel.app/sitemap.xml` to StudyJC's property.
- Do not use Change of Address because SpeedyStudy remains online as a hub.

No database migration is required for the branding split.

Deployment note: changing a Vercel project's Production Branch does not redeploy an existing deployment automatically. After switching it to `brand-migration`, push a new commit to that branch to trigger the Production deployment.
