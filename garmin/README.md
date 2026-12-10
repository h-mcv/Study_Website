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
- Verify background refresh while the app is closed and the glance updates when reopened. Garmin limits temporal service scheduling; test the separate native notification mechanism on the device.
- Confirm account isolation and no secrets in logs; verify real device before production deployment or store submission.
- Before a public listing, check Garmin's current app review guidelines, privacy policy and contact details, and test the actual device.

Only the Venu 3S is declared supported at present. When an exam has no recorded end time, duration remains a two-hour display estimate. Planner schedule parity must be verified separately against the React planner; server code originally ported the legacy timetable logic.

## Subject dashboard
Tap Subjects at the top of the timetable, or tap a class/exam linked to a subject. The dashboard reads unfinished homework and coursework, due dates, overdue counts, estimates, task details, latest recorded exam and test grades (separately), upcoming assessment and weak topics. It uses the same watch token and the same watch-schedule endpoint with view=subjects or view=subject. Details are fetched on demand and held in RAM only; no grade data is added to the background cache. Up to 12 pending tasks and five weak topics are shown per subject, with counts and a website hint for overflow. Deploy the updated watch-schedule function (including subjects.ts) to the same environment as the watch before testing. Run `deno test supabase/functions/watch-schedule/subjects_test.ts` from the repository root, then compile and test the watch UI and tap/back/swipe flows in the Venu 3S simulator and on the device.

## Additional watch features
- Swipe left/right to navigate dates, or open the header menu for Previous day, Next day and Today. Past/future days show all events; today's cached schedule remains separate.
- Subject performance shows recorded result count, simple unweighted average and best known percentages, percentage-point change between the two latest numeric results, and five recent grades. Unknown marks are excluded.
- Ordinary homework/project/other tasks with unique stable IDs can be completed using two taps. The server checks token ownership, subject and task identity, limits writes and uses a revision-conditional update. Coursework milestones, tests, and ambiguous records remain read-only. Completion does not generate reminders. Website clients must use revision-checked saves; verify database updated_at trigger and concurrent saves on staging before deployment.
- Standalone reminders use optional state.watchReminders = [{id,date,time,text,enabled,dismissed}]. No authoring controls or task coupling are added to the website. The watch lists today's reminders and attempts native Connect IQ notifications during refreshes, deduplicated by ID/date, with a 20-minute late window. API level 5.1+ and Notifications permission required. Test background delivery on a physical Venu 3S; it is best effort, not an alarm clock. The previous implicit timetable vibration has been removed. Tap date arrows to move day by day; the center header opens the menu.

## Garmin compliance / memory audit (2026-12-10)
The Venu 3S supports 768 KiB foreground and 64 KiB each for Glance and background. Source size is not compiled size or peak RAM. Target a modern watch-app with a glance and API level 5.1+; launcher icon is 70x70. Background uses a dedicated compact endpoint (six upcoming labels plus up to six due reminder records), and the glance reads its own small cache, not the full schedule. Full foreground schedule is limited to 100 events and a 12,000-byte JSON representation; a truncated response is flagged and the website remains the full source. Garmin serialized storage overhead is implementation-specific; confirm actual use with simulator. No grades in background. Poll every two minutes in foreground and every 15 minutes in background. Test peak heap, notifications, offline behavior, and prolonged battery impact before submitting. Public distribution requires an age gate excluding under-13s, appropriate privacy disclosures for study and assessment data, a working reviewer account/instructions where required, and no claim of guaranteed timed alerts. See https://developer.garmin.com/connect-iq/app-review-guidelines/ and https://developer.garmin.com/connect-iq/articles/device-reference/venu3s.html. No store approval or compiled size is claimed.

## Offline tools
Open Menu / Tools > Tools > CAO points. An unpaired watch can also open the offline Tools shortcut. Enter Mathematics, up to seven other Higher/Ordinary Level subjects and optional LCVP Link Modules. The calculator uses the standard CAO points grid (https://www.cao.ie/index.php?page=scoring&s=lce), adds 25 to Higher Level Maths grades H1-H6 before selecting the best six, marks counted scores with *, and excludes empty entries. It is an estimate for a single LC sitting, not an eligibility check, and excludes institution-specific foundation-level scoring and other qualifications. Reset clears all inputs after confirmation; entries are intentionally session-only. All processing is foreground-only, with native Menu2 controls, no new permissions, network requests or background workload. Simulator acceptance: enter six H1s including Maths (625); six H1s excluding Maths with H6 Maths (600); Maths H6 plus five H2s (511); O1/O2/O3/O4/O5/O6 (199); five H1s plus LCVP Distinction (566); verify excluded grades and reset/back navigation. Compile and measure memory on Venu 3S before release.
