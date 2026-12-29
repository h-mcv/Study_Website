# Switchable designs

Settings → Design offers Classic (default), Departures, Exam Paper and Summit. The choice is stored on the device (`study-design-v1`); `?design=classic|line|paper|summit` also sets it. It is presentation only: no study data, account or database change.

- `preview/src/designs/preference.ts` holds the choice and sets `data-design` on the page.
- `DesignNavigation.tsx` and `Dashboard.tsx` pick each design's menu and home screen. Both reuse the classic destinations, badges, search, dialogs, timetable grid and save commands.
- Each design's stylesheet is scoped to `html[data-design=…]`, so Classic is unaffected.

Compare them locally with `node scripts/preview-designs.mjs` (demo data, no real account).

First pass. Menus and home screens are new layouts; Tasks, Study plan, Flashcards, Classes and Tools have their own arrangements; every other screen keeps its layout and takes the design's type, colour and controls. Not yet redesigned: the landing and sign-in pages, study and test sessions, the past-paper editor, the installable mobile app, and SpeedyStudy. A new dashboard feature added to `LegacyDashboard` must also be added to the three homes.
