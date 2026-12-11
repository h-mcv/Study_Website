# Stage 1 main source integration (11 December 2026)

Owner requested the verified Stage 1 changes be pushed to main to begin testing. This is a source integration, **not a React production cutover**. The production database and canonical site configuration have not been approved for the new account client.

- Previous main: `d7be576941ac9cb699e3157e9796092b3c9af604`.
- Verified integration: `68a5e5e4080d1091a764af682522a547d63e2cc3` (documentation-only child of code `1920e3f436737c7cdbee517efa9f2c30f5036123`; [694 tests and six successful CI jobs](https://github.com/h-mcv/Study_Website/actions/runs/48787294376)).
- Both histories are retained as parents of the merge. The previous main is also retained at `backup/pre-react-main-2026-12-11`.
- Merge resolution: reviewed the 54 main-side commit subjects and native feature counterparts in [the 11 December reconciliation report](stage-one-closure-2026-12-11.md). Retain the verified native implementation and regression suite rather than reintroducing superseded main-only preview modules, static preview entry points or tests against retired APIs. This is a source-level decision, not a claim that every behavior or shared-path conflict has been independently validated.
- Keep the root `vercel.json` exactly from previous main (blob `b46c9fb1423ea03dd6706533831d452779ca7727`), which uses `npm run build` and `dist` for the legacy site. The staging branch's root Vercel config still invokes its dedicated staging-only builder; copying that config to main would fail production builds and apply preview noindex headers. No production React flag is enabled. The integrated legacy source also includes previously tested worker cache/transition protections and OpenKrillion storage verification; the next legacy production deployment may include those fixes.
- Current production alias deployment IDs before merge: LC `dpl_A3X2zzLTb4jSdHRQmZ9hN2SjEAmu`, JC `dpl_EHQVAKD3DAFThAQnMbyZNHTMWR1W`, hub `dpl_28LWHcBM1wAyzrAjrp8oGVPiZPTx`. Recheck before any rollback/promotion.
- Test the native React application using the already verified hosted staging deployments of the integrated application source:
  - LC https://studylc-588508p34-smart-study4.vercel.app/
  - JC https://studyjc-4z957ufg6-smart-study4.vercel.app/
  - hub https://study-website-2n1cjkktu-smart-study4.vercel.app/
  - LC/JC mobile: append `/mobile/`. Use disposable staging accounts only.
- Follow the [acceptance checklist](stage-one-user-acceptance.md) and [production preflight](production-preflight-2026-12-10.md). Do not apply unreviewed migrations to production, promote a staging deployment, or switch the canonical build until the database/security/acceptance gates are addressed. No production database changes, alias reassignment or React production deployment were made by this source merge.
