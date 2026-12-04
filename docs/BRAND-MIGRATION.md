# StudyLC / StudyJC deployment setup

The application remains in the root `index.html`. This small build step creates three static outputs from the same repository:

- `SITE_VARIANT=lc` builds StudyLC.
- `SITE_VARIANT=jc` builds StudyJC.
- `SITE_VARIANT=hub` builds the SpeedyStudy chooser page.

## Vercel projects

Keep the existing SpeedyStudy Vercel project and leave only `speedystudy.vercel.app` attached to it. Create two additional Vercel projects from this same GitHub repository:

| Project | Production domain | Environment variable |
| --- | --- | --- |
| SpeedyStudy (existing) | `speedystudy.vercel.app` | `SITE_VARIANT=hub` |
| StudyLC (new) | `studylc.vercel.app` | `SITE_VARIANT=lc` |
| StudyJC (new) | `studyjc.vercel.app` | `SITE_VARIANT=jc` |

For all three projects, use the repository root as the Root Directory, set the Build Command to `npm run build`, and set the Output Directory to `dist`. Framework Preset can remain Other. Set the environment variables for Production and Preview as appropriate. Do not configure different Supabase projects.

For StudyLC and StudyJC, set `SITE_VARIANT=lc` or `SITE_VARIANT=jc` respectively. Also optionally set `GOOGLE_SITE_VERIFICATION` to the verification token generated for that exact Search Console property. Do not reuse the existing SpeedyStudy token.

## Supabase Auth

Keep the existing Supabase project and data. In Authentication URL Configuration, retain the existing SpeedyStudy URL and add both new production domains to the allowed redirect URLs:

- `https://studylc.vercel.app/**`
- `https://studyjc.vercel.app/**`
- `https://speedystudy.vercel.app/**`

Keep the existing Supabase Auth callback URL configured with Google. The app builds its OAuth and email-confirmation return URLs from the current origin, so the two new domains should return users to the site they started on.

## Launch order

1. Deploy StudyLC and StudyJC as Preview deployments first.
2. Test sign-up/login, Google OAuth, password reset, flashcards, saved data, past papers, and the mobile PWA on both.
3. Deploy SpeedyStudy as the hub only after both destination sites work.
4. Verify each domain separately in Google Search Console and submit its own `/sitemap.xml`.
5. Keep the old SpeedyStudy Search Console property; do not use Change of Address because SpeedyStudy remains online as a hub.

No database migration is required for the branding split.
