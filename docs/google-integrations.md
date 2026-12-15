# Optional Google imports (StudyLC / StudyJC)

This feature does not replace Supabase sign-in. Verified Google login identity metadata may prefill empty onboarding name fields. A separate Google Identity Services token grant is used for each optional import, including personal or school accounts. The user must review individual fields, recurring activity series, subjects and assignments before adding them. Google access tokens remain in the browser's transient request flow and are not written to Supabase, local storage, logs or backups.

## Google Cloud configuration

1. Open Google Cloud Console in the project used for Google sign-in (or create a dedicated project for the integrations).
2. Enable People API, Google Calendar API, Google Classroom API and Google Tasks API. For Drive file import, also enable Google Drive API and Google Picker API.
3. Configure the OAuth consent screen, privacy policy, support email, approved domains and test users. Request only the scopes listed below. For public access complete applicable Google verification; school Workspace administrators may need to allow the app.
4. Create an OAuth client ID of type Web application. Set Authorized JavaScript origins to the exact origins used (no path): `https://studylc.vercel.app`, `https://studyjc.vercel.app` and, for GitHub Pages testing, `https://h-mcv.github.io`. Add development origins only if needed. Google Identity Services uses a popup for this token model, not the Supabase OAuth callback.
5. Expose the **public** client ID as `VITE_GOOGLE_INTEGRATIONS_CLIENT_ID` in the build environment. Do not put an OAuth client secret in Vite, repository code, or a public Pages build. Rebuild. For GitHub Actions, add repository variables with the names above; the Pages workflow passes them to the build. Do not change the existing Supabase OAuth redirect configuration.
6. For Drive, configure a browser-restricted API key (Picker and Drive APIs; include the authorised origins and required Google Picker iframe referrer as described in Google's Picker guide). Set `VITE_GOOGLE_PICKER_API_KEY` and `VITE_GOOGLE_PROJECT_NUMBER` (the numeric Cloud project number from the same project) in the build environment. These are public client configuration, not secret credentials.
7. Verify real consent with a test Google account and a separate school-managed test account before publication. Test cancellation, partial consent, duplicate import, date/time conversion, planner conflicts, account changes, and disconnection using https://myaccount.google.com/connections. Review the privacy notice and consent language before making it available to minors.

## Permissions

- Profile: `openid profile` and `https://www.googleapis.com/auth/user.birthday.read`. A full birthday is optional and is never inferred if the year is missing.
- Calendar: `https://www.googleapis.com/auth/calendar.events.readonly` and `https://www.googleapis.com/auth/calendar.calendarlist.readonly` (list readable calendars; choose one before fetching events).
- Classroom: `https://www.googleapis.com/auth/classroom.courses.readonly` and `https://www.googleapis.com/auth/classroom.coursework.me.readonly`.
- Tasks: `https://www.googleapis.com/auth/tasks.readonly`.
- Calendar export: `https://www.googleapis.com/auth/calendar.app.created` (only app-created secondary calendars).
- Drive file selection: `https://www.googleapis.com/auth/drive.file` (files explicitly chosen by the user).

## Behavior and limitations

- Calendar reads upcoming timed occurrences from the selected calendar over 28 days; one-off appointments require explicit opt-in, including actual cancellations/changed occurrences returned by Google. Private/confidential event names are replaced by Busy. All-day and overnight events are omitted. Dublin local times are used. Select the dated occurrence group or a separate explicitly labeled weekly copy if a stable pattern is observed. Weekly copies are school-term repeating events and are not a guarantee of future Google recurrence or exceptions. Planner conflict checks are atomic; remove conflicting selections and retry. Duplicate equivalent imports are skipped.
- Classroom reads active student courses and published assignments with due dates; it excludes work with TURNED_IN or RETURNED submission state. A separate grade import reads returned numeric marks with positive available points, requires explicit subject mapping, and displays weighted assignment totals separately in Subject performance and Insights. The recorded date is the submission's last update date, not necessarily the date graded. Grades can be re-imported or removed in Connected apps. Review class names before creating subjects. Google Tasks imports open dated tasks only.
- Only selected names, birthday, event titles/times, subjects, tasks and deadlines are persisted in the existing account snapshot. Google tokens, event descriptions, account email, locations and attendees are not saved by this integration.
- The implementation is user-triggered import/export, not background synchronisation. Calendar export creates a new secondary calendar for a reviewed 7-, 14- or 28-day selection; it does not modify existing calendars or sync future edits. Failed or cancelled exports may leave a partially populated calendar, explicitly reported to the user. The Drive picker is available in flashcard generation and learning material import; chosen PDFs/images enter the existing local upload workflow, and selected Docs/Slides are exported to PDF locally. No refresh token storage or continuous sync is implemented yet. Students can repeat the import for another calendar or account. Existing planner conflict checks remain authoritative; imported events are ordinary planner records, not an external availability feed. Other Google accounts can be selected in the permission popup per import. The existing sign-in account is unchanged. For removal, delete the imported study records in the usual tools and revoke the app permission in Google Account settings.
- Pages is a keyless backup; real OAuth testing there requires the configured public Google client ID and an actual account workspace. Existing test fixture/synthetic data is not a real Google account.

## Checks

`node --test tests/google-integrations.test.mjs`, `npm run typecheck`, `npm run lint`, `npm test`, and deployed consent-flow browser testing. No new Supabase database schema or privileged credential is required for this initial user-triggered import/export version.
