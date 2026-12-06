# Phase 00 parity baseline

Rollback revision `2d0b1f5812725cf24d303b697c1952b01d6cceec`. The current branch is `codex/studylc-next`. Tests use synthetic inputs, guest browser profiles and mocks.

## Measured baseline

| Evidence | Result |
| --- | --- |
| Source document sizes before build | Desktop 29,092 lines / 3,036,476 bytes. Mobile 26,783 lines / 2,741,804 bytes |
| Original Node suite on a clean archive | 21 passed |
| Original Node suite on the active working tree | 20 passed, 1 pre-existing catalogue failure |
| Checkpoint Node suite on clean base plus checkpoint code | 22 passed |
| Actual builds | LC, JC and hub built successfully on Node 24.17.0; active working-tree build sizes were about 27 MiB, 27 MiB and 25 MiB, including the separately developed archive |
| Publication change alone, before the canonical fix | LC 244, JC 241, hub 239 files. Every retained file matched its previous bytes |
| Chromium baseline | 9 guest cases passed in Chrome 158.0.8127.108. Calculator produced 5 for 2 + 3 on both brands and in both themes |
| Local loading measurements | Desktop LC and JC home 373 ms and 340 ms; calculator 256 ms and 251 ms; mobile entry 300 ms and 291 ms; hub 19 ms to DOMContentLoaded in one run |
| Requests in the local browser harness | Desktop home and calculator each served 16 local responses and blocked 7 external requests. Each mobile entry served 3 local responses and blocked 5 external requests. Hub served one local response and blocked none. The mocked SDK response is counted separately from local responses |

Timings are diagnostic for these specific browser fixtures. The bulk inline HTML, mocked account adapter, and blocked CDN requests make them unsuitable as live network performance numbers. They do not measure installed startup or signed-in interactions.

## Visual references

| Surface | Routes captured |
| --- | --- |
| StudyLC desktop | [Home](references/lc-home.png), [scientific calculator light](references/lc-calculator.png), [scientific calculator dark](references/lc-calculator-dark.png) |
| StudyJC desktop | [Home](references/jc-home.png), [scientific calculator light](references/jc-calculator.png), [scientific calculator dark](references/jc-calculator-dark.png) |
| Specialised mobile entry | [StudyLC](references/lc-mobile.png), [StudyJC](references/jc-mobile.png) |
| Hub | [Chooser](references/hub-home.png) |

These capture guest rendering on desktop 1280 × 900 and touch emulation 390 × 844. Any example dashboard visible on a landing screen is the legacy site's existing illustrative content. No account data was used.

Run `node tests/browser/legacy-baseline.cjs <artifacts-dir> [snapshot-dir]` using Playwright and Chromium. Provide `lc/`, `jc/` and `hub/` subdirectories containing the corresponding `dist/` results from the revision under test. For a locally provisioned installation, set `STUDY_PLAYWRIGHT_MODULE` to the installed Playwright module and optionally set `STUDY_CHROME_BIN` to a Chromium-compatible executable. Browser package installation and CI wiring belong to Phase 01. The harness emulates the calculator rewrite, blocks service workers and external requests, and uses an asynchronous mock guest client.

## Risk register and open Phase 00 evidence

| Risk | Existing evidence | Next verification |
| --- | --- | --- |
| Account swap or stale writes corrupt work | Synthetic tests for both bundles exercise revisions, account switch, failed sign-out and write/recovery conflict | Legacy and malformed cloud-read snapshots now have fixtures. Add cases for draft restores, session state and multi-tab sync. Verify against isolated staging before selecting any data adapter |
| CDN bootstrap failure blocks local tools | In an initial browser run with Supabase JS blocked, both public calculators and mobile entries failed before rendering. Rendering worked with the mocked guest SDK | Measure production transfer and actual deployed route behavior. Preserve this dependency finding for the parity migration of public tools |
| Origin-wide cache behaviour and installed updates | Desktop and mobile workers were inspected. The browser test disables workers | Capture service-worker install/cache assets, offline guest and old-to-new transition in a localhost browser fixture before changing worker strategy |
| Brand or route drift | Build and browser evidence on selected routes. Static route list includes both sitemaps and Vercel config | Verify dashboard branch/domain/redirect settings, remaining live routes and route-specific initial metadata |
| Losing small interactions in the large bundles | Broad feature and data inventories now exist | Desktop auth/sync and mobile guest review entry points are mapped. Continue with planner, course specs, Sparky and legacy tool actions |
| Ongoing exam-marking changes leave stale expectations | Active `tests/study-prep.test.mjs` fails where it expects entries removed from the prior route diff | Confirm intended catalogue in the exam-marking workstream before changing its test or route behaviour |

## Live public checks

Read-only HTTPS checks returned 200 for all three homepages and robots files, and for both calculator routes, mobile entry documents and mobile manifests. The brands, manifest names/scopes and sitemap domains agreed with the configuration. The initial calculator HTML shared the homepage title, and the initial HTML canonical on both brands pointed to the hub. The local fix gives each generated homepage its own domain canonical. Browser-generated calculator metadata remains route-specific. Actual Vercel serving of the fix requires an authorised deployment.

Vercel dashboard settings, the live Supabase migration list, signed-in screenshots, draft and session fixture coverage, service-worker upgrade behaviour, mobile real-device checks and browser accessibility remain unverified. These items remain open for the parity gate.

## Storage and mobile review follow-up

The clean-checkout Node suite passed 32/32, including ten new legacy-storage cases. The active checkout passed 31/32 with the existing catalogue failure. StudyLC, StudyJC and the hub built successfully from the isolated checkout. Chromium 158 passed 11/11 guest cases, including both mobile brands opening a synthetic legacy deck, revealing an answer, swiping in each direction, ignoring a predominantly vertical gesture, exiting and finding the original deck after reload. The same swipe case advanced two cards on the previous build with reduced motion. The worker is blocked in this harness, so this is browser-route evidence. No installed-device or offline claim follows from it.

## Service-worker follow-up

Loopback Chromium passed four isolated cases using actual built LC and JC desktop and mobile HTML and workers, with an inline synthetic guest SDK and all off-origin traffic blocked. It exercised first registration, old/sibling cache handling, cache population, offline fallback, reading the fixture deck, and an update generated by changing the served worker version. The fixture verifies app-shell behaviour with the account service mocked. A separate SDK script was intermittently unavailable on browser reload during the initial probe, so cold offline boot with real CDN dependencies is still unverified. An early combined-scope probe also exposed inconsistent controller acquisition. Verify an existing desktop client switching to the installed mobile worker on real devices, together with online-to-offline transitions and actual deployment cache headers.

The worker updates advance the desktop cache to `simple-study-v8` and mobile to `simple-study-mobile-v6`. Activation removes old caches within each worker's family and preserves the sibling and unrelated caches. Data in localStorage and IndexedDB is outside that activation cleanup. The guarded worker blocks authenticated and unrelated off-origin requests from its cache, declines private/no-store responses, and retains approved public CDN asset caching. The shell still uses the existing curriculum enhancement.
