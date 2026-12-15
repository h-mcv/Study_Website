# Manual Vercel production releases

GitHub Pages remains the automatic deployment target for website changes on main.
The repository's root vercel.json disables automatic Git-triggered Vercel deployments, including previews, for branches containing this configuration. Merge main into older active branches before pushing them.

The three existing Vercel projects remain Git-connected:
- StudyLC: https://vercel.com/smart-study4/studylc/deployments
- StudyJC: https://vercel.com/smart-study4/studyjc/deployments
- SpeedyStudy hub: https://vercel.com/smart-study4/study-website/deployments

## Release manually
1. Check that the intended main commit has passed the applicable tests and Pages deployment.
2. Open the desired Vercel project's Deployments tab, use the three-dot menu and select Create Deployment.
3. Enter main for the latest branch version, or the exact verified commit SHA on main, and select the main/production configuration.
4. Create Deployment and verify that the build is READY and the intended production domain serves it.
5. Repeat only for other brands that need updating.

An authorized Vercel API client can also create a production deployment for the existing project from GitHub org h-mcv, repository Study_Website, ref main and the chosen SHA. Keep the existing per-project production environment and release checks. No token, deploy hook URL or other credential should be placed in the repository. Do not redeploy an older build when the intention is to publish the latest main.

Automatic Git deployments can be restored by setting git.deploymentEnabled to true in vercel.json. Manual deployments still consume the Hobby deployment allowance. This change does not stop or delete existing live deployments, disconnect Git, or schedule automatic Vercel releases.

Official instructions: https://vercel.com/docs/git#creating-a-deployment-from-a-git-reference
