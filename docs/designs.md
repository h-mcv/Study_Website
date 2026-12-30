# Switchable designs

Settings → Design offers Classic (default), Up Next, My Day and Subjects. The choice is stored on the device (`study-design-v1`); `?design=classic|next|day|subjects` also sets it. It is presentation only: no study data, account or database change.

Each new design is built around a question a student arrives with, not around a theme:

| Design | Question | Home screen | Menu |
|---|---|---|---|
| Up Next | What do I do now? | One task or suggestion at full size, the rest queued | Five tabs: Now, Plan, Revise, Exams, More |
| My Day | What does today look like? | A timeline of classes and study blocks, with due work beside it; tomorrow once today is over | Grouped side list; tab bar and menu on phones |
| Subjects | How is each subject going? | A tile per subject, most pressing first, opening to its tasks and revision links | Top bar and an "All pages" sheet |

The first set (Departures, Exam Paper, Summit, commit `1b412636`) was themed around metaphors over the same structure. The owner did not like them and they were removed.

- `preview/src/designs/preference.ts` holds the choice and sets `data-design` on the page.
- `DesignNavigation.tsx` and `Dashboard.tsx` pick each design's menu and home screen. All reuse the classic destinations, badges, search, dialogs, timetable grid and save commands.
- `home-model.ts` decides queue order and subject order from the planner's own data (`tests/design-home-model.test.mjs`).
- Each design's stylesheet is scoped to `html[data-design=…]`, so Classic is unaffected.

"Not now" in Up Next only reorders the queue on screen. In the demo (guest) build, the Flashcards and Syllabus links open the whole page rather than the one subject; signed-in accounts open the subject.

Compare them locally with `node scripts/preview-designs.mjs` (demo data, no real account).

Menus and home screens are new layouts, and the inner pages used most (Tasks, Study plan, Flashcards, Classes) are restyled or rearranged. Every other screen keeps its layout and takes the design's type, colour and controls. Not yet redesigned: the landing and sign-in pages, study and test sessions, the past-paper editor, the installable mobile app, and SpeedyStudy. A new dashboard feature added to `LegacyDashboard` must also be added to the three homes.
