# StudyLC / StudyJC — Garmin Venu 3S companion

Status: source-level reliability improvements only; **not compiled or tested on a device**. Do not publish or deploy this branch until verified. The watch uses the StudyLC/StudyJC account's existing Supabase schedule, not Garmin Health API credentials.

## Local build and installation

1. Install Garmin's Connect IQ SDK Manager from https://developer.garmin.com/connect-iq/sdk/ and install the Venu 3S device profile. Install VS Code's Monkey C extension and Java as required. Run Monkey C: Verify Installation.
2. Open this garmin directory, generate a developer signing key using the extension (keep it private and backed up), and build for venu3s. Run in the simulator first.
3. For personal USB testing, use Monkey C: Build for Device and copy the signed PRG to GARMIN/APPS on the watch. A sideload may not expose phone app settings. The app now attempts to offer an on-watch text picker when unpaired; test this on the actual device. For the phone app-settings flow, export an IQ package and use a private Connect IQ beta listing, then install from the listing.
4. Sign in to the matching StudyLC/StudyJC environment, go to Settings > Garmin Watch and generate the eight-digit code. Enter it on the watch (tap the unpaired view) or in the store-installed app's settings. Codes expire in ten minutes; generate another after use or expiry.
5. Keep the paired phone and Garmin Connect connected for network requests; tap the full app to refresh. Today's cached schedule is available offline; yesterday's schedule is deliberately not shown.

## Backend readiness

The hard-coded API URL in source/ApiClient.mc currently targets the production project. For a staging test, change it in a local test build to the verified staging project URL before generating a staging code. Never mix environments. Check that the watch-pair, watch-exchange and watch-schedule functions are deployed in the chosen environment, and that watch token tables and the consume_edge_budget / consume_watch_pairing_code RPC migrations are applied. watch-exchange and watch-schedule use their own auth and require gateway verify_jwt=false. Do not put service-role keys or pairing codes in source or build artifacts.

## Verification checklist

- Build the device profile and inspect simulator errors.
- Test an eight-digit code including a leading zero, expired/used code, a wrong code, and retry after network interruption.
- Confirm successful pairing immediately fetches the correct account's current schedule and registers background refresh.
- Check empty day, completed events, exams without times, offline today, midnight rollover and disconnect/re-pair; compare against the React planner.
- Verify background refresh while the app is closed and the glance updates when reopened. Garmin limits temporal service scheduling; vibration reminders are foreground-only because the Attention module is not documented for background execution.
- Confirm account isolation and no secrets in logs; verify real device before production deployment or store submission.
- Before a public listing, check Garmin's current app review guidelines, privacy policy and contact details, and test the actual device.

Only the Venu 3S is declared supported at present. The exam duration remains a two-hour display estimate. Planner schedule parity must be verified separately against the React planner; server code originally ported the legacy timetable logic.

## Subject dashboard
Tap Subjects at the top of the timetable, or tap a class/exam linked to a subject. The dashboard reads unfinished homework and coursework, due dates, overdue counts, estimates, task details, latest recorded exam and test grades (separately), upcoming assessment and weak topics. It uses the same watch token and the same watch-schedule endpoint with view=subjects or view=subject. Details are fetched on demand and held in RAM only; no grade data is added to the background cache. Up to 12 pending tasks and five weak topics are shown per subject, with counts and a website hint for overflow. Deploy the updated watch-schedule function (including subjects.ts) to the same environment as the watch before testing. Run `deno test supabase/functions/watch-schedule/subjects_test.ts` from the repository root, then compile and test the watch UI and tap/back/swipe flows in the Venu 3S simulator and on the device.
