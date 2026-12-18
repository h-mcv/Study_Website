# StudyLC and StudyJC — Sparky website reference

This user-facing manual covers the React website as represented in the source tree. Visibility, permissions, service availability and deployment can differ. The assistant uses the structured version of this document in `preview/src/features/assistant/website-guide.ts` and retrieves only relevant passages; actual routes and tool visibility are derived from the app registries. No private account data is included.

## Dashboard, navigation and search

**Location:** /

Dashboard is the main workspace overview. Use the sidebar to open Tasks, Flashcards, Classes, Timetable, Tests and Exams, Past Papers, Study, Insights, University Tools (LC), Tools, Chat and Fun as available. Search at the bottom of the sidebar finds pages and currently visible tools. Settings is beside Search. A collapsed sidebar shows icons; hover or change Sidebar in Settings. StudyLC is for Leaving Certificate; StudyJC is for Junior Cycle. Some account features require sign-in, and mobile layouts differ.

## Sign-in, profile and school year

**Location:** Settings > Account and profile

Sign in or create an account using the available authentication options; password recovery uses the reset flow. In Settings > Account and profile, edit first name, last name, optional date of birth, year (1st–6th) and school-year start/end. Year helps determine graduation year and exam eligibility; term dates control weekly school scheduling. Save profile edits. Guest work is browser-local and account sync requires verified sign-in; review local imports rather than replacing an existing account. Year rollover is reviewed rather than silently deleting historical work.

## Appearance, site colours and sidebar

**Location:** Settings > Appearance

Appearance offers Light, Dark and Colour. Colour mode uses a custom site accent and initially matches timetable colours. Site colour appears in Colour mode. Sidebar options are Expand on hover (compact until hovered), Always expanded (full labels) and Always collapsed (icons). Subject colours are edited per subject, not via the global site accent.

## Timetable display styles

**Location:** Settings > Appearance > Timetable style

Ten timetable layouts: Boxes (rounded time grid), Outline (bordered cards), Monochrome (one chosen colour), Table (time rows), Periods (school-period indexed), Agenda (daily list), Day view (single day), By subject (grouped classes), Timeline (horizontal bars) and Clock (circular day). Choose a timetable colour in Monochrome mode. Display changes do not move classes or alter their times.

## School selection, periods and schedule matching

**Location:** Settings > School and study settings; /timetable

Choose or change school in Settings; matching period times and presets may load for review. Existing classes and study work are retained. School-managed timetable events use the school's period editor/schedule matching rather than ordinary free-form edits. Review schedule conflicts and changes before applying them. Class details can include teacher/location and notes.

## Study preferences

**Location:** Settings > School and study settings > Study preferences

Study intensity: Light, Moderate or Intense. Preferred time: Morning, Afternoon, Evening or Flexible. Weekday/weekend balance: Weekday, Weekend or Even. Session length: Short, Long or Flexible. Eligible senior students can select a target points band (Under 300, 300–399, 400–499, 500–599, 600+). Add optional free-text preferences, such as keeping Sundays free. These guide recommendations rather than guarantee results. Review and save the dialog.

## Study planning mode

**Location:** Settings > School and study settings; /study

Topic by topic plans specific homework/topics; Subject only chooses subjects while the student chooses activities; Nothing leaves study content to the student; My own timetable uses a custom weekly subject/time template. Change mode under school/study settings. A plan uses available study blocks and saved priorities; clashes and protected commitments are not automatically discarded. Existing logs should be preserved when regenerating.

## Notifications and accessibility

**Location:** Settings > Notifications; Settings > Accessibility

Study notifications enable browser alerts for important deadlines when permission is granted. Chat notifications enable desktop social alerts where supported; unread badges remain even when disabled. Dyslexia-friendly/slower guided tours give more time to read tour steps, rather than changing academic content. Browser/device permissions may also need to be enabled.

## Flashcard preferences

**Location:** Settings > School and study settings

Flashcard audio uses browser speech for supported modes such as Click Through, Listening and Gravity where available. Flashcard focus mode hides header/sidebar in active sessions to reduce distractions. These settings do not edit the deck or erase progress. Audio may require browser support and user interaction.

## Connected services: Google, Spotify and Garmin

**Location:** Settings > Connected services/devices

Google connection may offer profile import, recurring calendar activities, Classroom work and Tasks, depending on granted permissions and configuration. Review suggested imports; do not assume signing in with Google automatically enables every integration. Spotify connection supports study playback where configured and requires Premium; disconnect removes the connection. Garmin Watch pairing uses a code in Settings with a compatible installed watch app. Sync while connected; offline availability depends on the watch/app version and cached data. Do not promise live Bluetooth or automatic updates when the phone is off.

## Backup, recovery, sample data and reset

**Location:** Settings > Data and privacy

Export account backup downloads saved study workspace JSON; separate services such as chat messages or PDF answers are not included. Import a study backup file previews contents; full import is restricted to empty accounts without conflicting device work. Existing accounts can recover selected independent decks. Advanced recovery reviews device/cloud copies and available deck backups; do not overwrite newer records. Add sample week adds fictional planner data to an empty planner. Start over removes timetable events, tasks, holidays and reminders after review, retaining flashcards, grades, notes and subjects. Privacy notice explains data handling. Refresh account data before retrying an unconfirmed save; avoid repeated writes. Sign out under Session.

## Homework and project tasks

**Location:** /tasks

Open Tasks to add homework or a project with title, subject, deadline, estimated minutes, notes and online/important flags where shown. Mark finished work complete; reopen if necessary. Edit task details or use the delete action to remove a task after reviewing it. Tests belong in Tests and Exams. Subject-linked completion may create an appropriate class reminder. Linked coursework or protected records may require their original editor. Sparky can propose task changes when shared context is enabled.

## Reminders

**Location:** /tasks

Use the Reminders area of Tasks for general reminders: enter text, date, optional time and importance. Edit or dismiss existing reminders. Some timetable occurrences support attached reminders. A reminder appearing in the planner does not guarantee a push notification; browser permission and notification rules apply.

## Timetable, calendar, activities and holidays

**Location:** /timetable

Open Timetable to view days and weeks. Add dated one-off events or recurring weekly events using days and times; choose Class, Activity, Sleep, Meal, Travel or Study as appropriate. Add subject, location/teacher and notes. Self-study and supervised study are distinct; supervised sessions cannot be skipped through ordinary self-study controls. Move eligible occurrences or edit regular series carefully; conflicts and managed school events have safeguards. Add holidays/day off to mark dates away. Review imported timetable photos/text through Sparky before saving. Use available timetable view/export controls; exact controls can differ by surface.

## Study plan, focus timer and learning sessions

**Location:** /study

Study is the planning/session workspace. Choose the day and available study block, review planned tasks/topics or subjects, then start a session. Work through offered activities, record time, completion and confidence, and save the session. Planning mode and subject targets influence suggestions. The learning system can use saved study materials, flashcards and past work where available; do not promise a particular activity if there is no suitable source. Focus timer supports adjustable work and break durations where shown. Saved logs feed Insights. If a session is pending, finish/discard it before changing account or refreshing.

## Classes and subjects

**Location:** /classes

Open Classes and select a subject. Subject details include name, curriculum category, level (Higher, Ordinary, Foundation, Common or unspecified where relevant), active/exam-subject status, weekly study target and colour. Class pages organise topics, results, notebook, language wordbank and available course information. Topic states include learning, paused and done; use confidence or difficulty check-ins to indicate how well you know a topic. Subject colour is used by associated class displays. Do not delete/recreate a subject just to change its colour or level.

## Subject notebooks, maths pages and whiteboards

**Location:** /classes

Classes > select subject > Notebook/Notes. Create sections to organise pages. Page types are document, maths and whiteboard. Documents support text and available rich formatting, page style (blank/lined) and margins; maths and whiteboard pages offer drawing surfaces, with grid controls for maths. Rename or organise pages without replacing their content. Drawing, images, equations and legacy rich blocks may have separate editors. Selected pages can be printed; available crop/Maths Helper handoffs send only the chosen question after consent. Sparky can create and rename pages or append to plain-text notes, but cannot flatten rich content.

## Language wordbanks

**Location:** /classes

Choose a language subject in Classes and open Wordbank. Add foreign-language phrase + English meaning, infinitive + English meaning, or a word with synonyms. Use available learned-tense/conjugation controls and import review for vocabulary photos where supported. Saved verb conjugations belong to their original infinitive. Keep entries within the correct subject; language tools and available modes vary by language.

## Flashcard library, creation and organisation

**Location:** /flashcards

Open Flashcards, select a subject, and choose Create Flashcards. Available creation modes include manual, pasted terms, photo/source extraction, Magic Notes and Quizlet import where offered; review generated/imported cards before saving. Name the deck and choose its subject. Organise decks with folders, sections and subsections; edit terms/definitions, move or reorder cards using the editor. Private decks are distinct from shared/community decks. Use the deck menu for rename, move, visibility and supported actions; deletion is destructive and should be confirmed.

## Flashcard formats and media

**Location:** /flashcards

The flashcard editor supports plain front/back and additional formats where available, including information, images, diagrams/graphs, structured recall, vocabulary and music/media. Use the format-specific editor for coordinates, images, audio extracts and structured fields; a plain text import does not preserve complex formatting. Music formats can distinguish whole pieces and extracts when supported by the deck/editor. Existing media or incomplete cards should be recovered instead of overwritten.

## Studying flashcards and Smart Test

**Location:** /flashcards

Open a deck and choose a study/test mode. Click Through or flip-through reveals the answer and allows self-paced revision; mobile may support swiping. Smart Test and available test modes ask active-recall questions such as multiple choice or typed answers, with format-specific exercises when supported. Review incorrect answers and feedback; saved outcomes can help prioritise weaker material. Use Study all decks if offered for the current subject/library. Resume saved reviews where available; do not assume every card format supports every mode.

## Community decks and sharing

**Location:** /community

Browse/search community flashcard decks, inspect a deck before importing it, and save a separate copy to the appropriate subject where supported. Deck sharing and visibility use explicit controls; private decks are not automatically public. Published/shared decks have additional edit/delete safeguards. Report inappropriate content through the available reporting control. Do not share personal or copyrighted material without permission.

## Tests, Exams, results and official sittings

**Location:** /tests-and-exams

Use Tests and Exams for scheduled tests/exams and results, rather than homework. Add or edit supported assessments and exam sittings, then record marks/grades and notes after the exam. Official SEC sittings depend on the released timetable, exam year and selected subjects; never invent dates. Review imported timetable or marked-exam photos before saving extracted data. Check original teacher marks/marking schemes and distinguish estimated AI feedback from confirmed results. Some official or linked entries are protected.

## Past Papers and marking schemes

**Location:** /past-papers

Open Past Papers, choose subject, year, level and paper/language as available. Open the PDF, use its viewer and answer/annotation controls, and choose Marking Scheme to view the matched scheme alongside where supported. Check the printed paper number, component and language before using a suggested scheme. Recent papers let you continue previously opened documents. Use Paper options to open the original PDF; archive loading can be retried or a local archive folder connected. Save/record results via the available workflow; guest/local and account answer storage differ.

## Exam preparation, marking and mistake practice

**Location:** /exam-prep

Exam-preparation and assessment capabilities vary with the current release and may not be promoted in navigation. Use Past Papers and Tests and Exams for the visible paper and result workflows. Where an AI marking or marked-exam import control is available, review question, student answer, scheme and suggested feedback before saving. Do not claim fully automatic whole-paper marking, question-by-topic indexing, custom mocks or exam readiness are visible just because underlying code exists. Official marks are not replaced by an AI estimate.

## Insights and progress

**Location:** /insights

Insights displays recorded performance, study history and available subject breakdowns. Select or filter the relevant subject/period where offered. Results depend on saved evidence; missing data is not zero attainment. Subject colours should follow saved subject colours. Use study logs, flashcard reviews and assessment results to populate relevant charts. Do not treat estimated readiness or historical scores as guarantees of future marks.

## Maths Helper

**Location:** /maths-helper

Maths Helper is a sign-in-gated AI tutor. Select course (LC/JC), subject and exam level, then choose explanation level: Solve, Normal, Help or Ultra Help. Type a question, use Equations for mathematical structures/functions/constants, or attach a supported photo. Ask follow-up questions about steps. It can help explain exam-style methods, but verify important results and do not assume answers are official marking guidance. Public deterministic calculators are separate.

## Sparky and account action tools

**Location:** /sparky

Sparky can answer general study and website questions. Website-reference help does not require sharing private study data. Enable the study context option to let it see a bounded summary of relevant saved records. Named actions can propose changes to tasks, reminders, events, holidays, subjects, topics, exam creation, study plans, flashcard decks/folders, notebooks, wordbanks and LC CAO choices in builds that include the expanded registry. Review the resolved action and arguments, then Confirm or Discard. It cannot replace account JSON or claim a change before a confirmed save. One action per response, with bounded card batches. Timetable photo/text import is a separate reviewed flow.

## University Tools directory (StudyLC only)

**Location:** /university-tools

StudyLC only. Open University Tools for Course Explorer, College Explorer, Favourites, My CAO list, CAO resources, CAO points calculator, Grades for a points target and Grade Explorer. Course-related comparison and AI features can be reached from the explorer or course pages. The old standalone eligibility checker is retired; use subject-requirement filters in Course Explorer. These are planning tools, not an official application.

## Course Explorer and course research (StudyLC only)

**Location:** /university-tools?tab=courses

Search by name/code and use available institution, subject, location, level, points and entry-requirement filters. Use saved-subject eligibility filters to hide clearly incompatible courses; unknown requirements need checking. Courses significantly above recorded points may be highlighted as stretch options where that display is available. Open a course for historical admission points, requirements, researched programme sections, related courses, and written comparisons where data exists. Related courses can be similar, higher or lower points. Historical points are not guaranteed future cutoffs. Favourite, Compare (two to four courses), or add to CAO list. Course AI uses catalogue context; research depth differs by course.

## College Explorer (StudyLC only)

**Location:** /university-tools?tab=colleges

Choose a college to view available location, overview, course counts by NFQ level, subject areas, published rankings with edition/scope, available researched facts and official prospectus/resources. Follow a course to its individual page. Research fields vary by institution; do not invent facilities, reviews or accommodation prices. Verify current fees, housing, dates and course details with the college.

## Favourites, CAO lists and resources (StudyLC only)

**Location:** /university-tools?tab=cao

Favourite courses to shortlist; add them to My CAO list to organise actual preferences. Reorder choices using up/down, remove choices or export the list. Level 8 and Level 6/7 lists are separate; normally ten choices each. Rank in genuine preference order, not by points. This list is not submitted to CAO. CAO resources links to the official handbook, dates/fees, restricted courses, Change of Mind, applications, DARE/HEAR and SUSI. Verify deadlines officially.

## CAO points, grades target and Grade Explorer (StudyLC only)

**Location:** /university-tools

CAO points calculator totals eligible best six Leaving Certificate subject scores and applicable Higher Maths bonus. Grades for a points target is a separate calculator: enter 0–625, choose whether to include eligible Higher Level Maths bonus, then find example grade combinations; these are not an offer or eligibility check. Grade Explorer shows historical LC grade statistics by available subject/year; use the actual dataset and denominators rather than guessing. Points and requirements are distinct.

## Formula Book (StudyLC only)

**Location:** /formula-book

StudyLC Formula Book provides mathematical/scientific reference material. Use the available contents, search and page navigation/zoom controls. If using an exam, check the official permitted Formulae and Tables edition. Maths Helper is a separate sign-in-gated tutor.

## Study tools directory

**Location:** /tools

Tools lists the currently visible calculator/reference tools for the current cycle. Search the sidebar or open a tool directly from its card. The registry includes additional implemented tools not currently promoted; do not recommend hidden tools as if they were visible. University-specific calculators also appear under University Tools. The tool catalogue supplied separately reflects current route and visibility rules.

## Chat rooms and Hello

**Location:** /chat-rooms

Chat opens Hello by default where integrated; use the switcher to change to StudyLC chat when available. Hello is a separate service and may have its own session. StudyLC chat supports available room/direct/group features, invitations, unread badges and attachments for signed-in accounts. The embed must allow the website origin; if it fails, try the provided alternative/open option or StudyLC chat. Do not share passwords or pairing codes.

## Fun, games and Sparky’s Closet

**Location:** /games

Open Fun for study-break games and Sparky’s Closet. Games include Texas Hold’em (virtual chips only), Solitaire, Blackjack, Higher or Lower, Snake, 2048, Tic-Tac-Toe, Simon Says, Whack-a-Mole, Minesweeper, Breakout, Flappy Bird, Block Blast, Wordle, Crossword, Connections, Ultimate Tic-Tac-Toe, Word Solitaire, Jelly Busters, Crossy Road and OpenKrillion. Some offer online play, leaderboards or saved progress when connected. Closet lets students customise Sparky using available virtual rewards/items; never imply real-money purchases.

## Feedback, help and feature requests

**Location:** /feature-requests

Settings > help/feature requests provides Replay Sparky’s tour and View feature requests. Use the visible feedback or request control to describe a bug or suggested change, including the page and what happened. Do not submit passwords, private records or other sensitive material. Requests are not guaranteed to be implemented. Automatic review queues or course research requests should only be described as available if the current interface exposes them.

## Mobile, offline and sync

**Location:** /mobile/

StudyLC/StudyJC mobile layouts may expose a smaller set of features. Install the web app through supported browser controls if offered. Saved/cached flashcard content and offline edits may be available; AI, archive downloads and online account features usually require connectivity. Reconnect and review Sync offline edits when prompted. A failed sync does not prove data is lost; use recovery options before deleting local copies. Guest data is device-specific.

## Individual calculator and practice tool reference

Availability is derived at runtime from `preview/src/tools.ts`; implemented tools may be hidden or cycle-restricted. Do not infer visibility from this list alone.

### matrix-calculator

Enter matrices and select a supported matrix operation; check dimensions.

### graph-plotter

Enter functions and adjust viewing range to explore graphs.

### probability-distribution

Select distribution and parameters to compute probabilities/statistics.

### chemical-equation-balancer

Enter a chemical equation with correct formulae and balance coefficients.

### differentiation-calculator

Enter a function to differentiate; check variable and domain.

### integration-calculator

Enter a function and available bounds/options to integrate.

### exam-countdown

Select an exam date to calculate remaining time.

### exam-time-allocation

Enter exam duration, marks and chosen questions to allocate time.

### irish-verb-conjugator

Select an Irish verb and tense/person where supported.

### spanish-verb-conjugator

Select an infinitive, tense and person for conjugations.

### bibliography-generator

Enter source details and select an available citation style.

### printable-study-timetable

Build a study timetable and print/export through the available controls.

### circuit-simulator

Build or adjust a circuit and explore electrical relationships.

### ray-diagram-simulator

Adjust optical setup to explore ray paths and image formation.

### economics-simulator

Change economic parameters and explore model outcomes.

### economics-graph-generator

Create labelled economic diagrams from supported graph types.

### physics-virtual-lab

Adjust virtual experiment inputs and inspect model results.

### quadratic-solver

Enter coefficients a, b and c for ax²+bx+c=0; solve and inspect roots/working.

### simultaneous-equation-solver

Enter coefficients and constants for two linear equations to solve for unknowns.

### suvat-calculator

Enter known motion quantities with consistent units and choose unknown; assumes constant acceleration.

### trigonometry-solver

Enter known triangle sides/angles and solve supported cases; check degrees/radians.

### chemistry-calculator

Select the supported chemistry calculation and enter quantities/units.

### significant-figures-calculator

Enter a number and desired precision; inspect significant-figure rounding.

### unit-converter

Choose unit category, source/target units and value; check dimensions.

### word-counter

Paste text to count words and available text statistics.

### statistics-calculator

Enter numeric data to calculate available descriptive statistics.

### periodic-table

Search/select elements to inspect available atomic facts.

### scientific-calculator

Enter an expression via keypad or keyboard; check angle mode, brackets and order of operations.

### cao-points-calculator

Enter LC grades; calculate eligible best-six points and applicable Higher Maths bonus.

### grade-boundaries

Enter marks/total or percentage and select relevant grading scheme.

### study-catch-up-planner

Enter available study time and workload to explore catch-up plans.

### essay-planner

Organise thesis, arguments and supporting evidence.

### pomodoro-timer

Set focus and break lengths, start/pause/reset as offered.

### coursework-deadlines

Review available coursework dates; verify current official deadlines.

### subject-choice-adviser

Explore subject combinations; confirm requirements with school/college.

### cao-eligibility-checker

Retired standalone tool; use University Tools > Course Explorer subject requirements.

### sraith-pictiur-randomiser

Practise Irish picture sequences using available prompts.

### marks-needed-calculator

Enter marks and target to calculate required remaining marks.

### applied-maths-simulator

Adjust mathematical motion/model parameters and inspect outcomes.

### accounting-worksheet

Generate or practise supported accounting worksheets.

### biology-diagram-trainer

Practise identifying/labeling biological diagrams.

### music-interval-trainer

Practise identifying musical intervals.

### music-chord-trainer

Practise recognising chord types.

### music-theory-trainer

Practise available music theory questions.

### oral-practice

Use supported speaking prompts and practice controls.

### listening-practice

Use available listening prompts/audio controls.

### translate

Enter text, choose source/target languages and translate where service is available.

### leaving-cert-grade-explorer

Explore available historical LC results by subject/year/level; not a prediction.

## Detailed button and control journeys

### Dashboard and sidebar controls

**Location:** /

Sidebar → select page icon/name to navigate. Search (bottom sidebar) opens Search pages and tools; type a page/tool name then select a result, or Close/Escape to dismiss. Settings opens grouped settings dialog; close after saving pending profile edits. Navigation may be collapsed to icons. Dashboard is home. Account-specific sections can be gated; don't tell a student to open admin tools.

### Settings controls and effects

**Location:** Settings

Account and profile: First name, Last name, Date of birth, Year and Term starts/ends are editable fields; save applies reviewed profile changes. Refresh account data reloads verified state, not a reset. Appearance buttons Light/Dark/Colour select theme; Site colour picks accent in Colour mode. Timetable style buttons choose one of ten layouts; Timetable colour applies to Monochrome. Sidebar choices affect navigation width. School → Choose your school/Change school opens selection/review. Study preferences opens choices for intensity, time of day, weekend balance, session length, target and notes. Notifications, flashcard audio, focus mode and accessibility are toggles; ? opens explanatory help; permissions may be required. Replay Sparky's tour restarts walkthrough. Export account backup downloads saved study JSON; Import a study backup file previews selected file; Advanced recovery compares available copies. Add sample week and Start over require review. View privacy notice expands notice; Sign out ends session after pending changes are protected.

### Timetable buttons and event editor actions

**Location:** /timetable

Timetable → Weekly pattern shows recurring schedule; This week's schedule shows dated occurrences. Add to timetable opens event creation; select event type, subject, dates/days, times and other details, then save. Select an event to see contextual actions: Edit this time changes a single occurrence, Edit series changes recurrence, Delete this time removes/skips that occurrence, Delete series removes eligible series. Managed school events expose Edit teacher or notes rather than unrestricted edits. Edit periods opens school-period editor. Dates away → Add holiday or day off opens name/start/end/type fields; Save dates records the range. Print timetable / Print / Save as PDF opens printable output. Close/Cancel dismiss without committing pending edits. Actions depend on protection, ownership and occurrence type.

### Study page controls and session logging

**Location:** /study

Study → Previous day/Next day navigate dated plans, Today returns to current date. How this works opens the guidance, Got it closes. Build my timetable appears for custom mode and opens weekly subject/time allocation. Add a study block creates a timetable study slot when none are eligible. Start Study Mode opens the available guided session. Log this opens the actual study entry; edit What did you actually study?, then Save or Cancel. Logging time is not proof of mastery and doesn't complete work automatically. Mistake notebook opens the available saved-mistake view. Session-specific controls appear according to activity type and current review state; no one universal sequence of buttons.

### Classes and topic controls

**Location:** /classes

Classes → Search subjects filters subjects; select one to open subject workspace. New topic/Topic name/Add topic create a class topic. Topic details and difficulty expands evidence/rating controls. Rename opens name edit; Save name commits, Cancel discards. Complete marks learning status done, Pause pauses, Return to learning reactivates; Delete removes eligible selected topic after review. These affect planning eligibility but do not by themselves prove mastery. Back to Classes/All subjects returns to subject list. Syllabus tracker, Oral practice and Listening practice appear only where applicable and available.

### Flashcard creation, editor and recovery controls

**Location:** /flashcards

Flashcards → subject/deck → Create Flashcards opens the creation modal and source modes. Manual creates terms/cards; paste/import/extraction creates a reviewable draft, not automatic publication. Add card opens individual card editor. Select deck and use its contextual actions for deck name, subject, folders, sections, reorder, visibility and supported formats. Share flashcard deck / Deck privacy control publishing or access; Import shared set creates a reviewed copy. Recover flashcard drafts opens available device recovery. Close dismisses modal subject to unsaved-work checks. Study modes depend on deck type: Click Through reveals answers, Smart Test asks questions and records outcomes when supported. Do not equate imported cards with independently recalled knowledge.

### Past Papers browsing, viewer and result controls

**Location:** /past-papers

Past Papers → select subject → year/paper row → Open loads PDF. Open marking scheme opens scheme directly; Marking Scheme opens or toggles suggested paired scheme. Paper options contains Possible marking schemes selector, original PDF link and Mark a question from this paper when available. Choose correct language/component and verify printed identity. Browse papers returns to archive; Record results opens result workflow. Recent papers → Continue reopens a recent document. Connect a folder/Change folder selects local archive files; Retry archive repeats failed load without altering account data. Viewer/answer/marking controls may differ by release and authentication.

### University Tools buttons, filters and details

**Location:** /university-tools

University Tools → Course Explorer lists courses; open name/code for details. Favourite star toggles saved status. Compare adds/removes course from comparison (2–4); + CAO list adds it to planning choices, On CAO list indicates already added. Entry requirements and About the course sections expose details; expand research headings to read. More requirement details expands reasons. Related courses: Similar courses, Higher points, Lower points select suggestions (higher/lower unavailable for unknown comparable score). College name opens college profile; Back to colleges returns. My CAO list → Find courses, Export list, up/down moves and Remove (confirmed) manage choices. Grades for a points target → Target CAO points, include eligible HL Maths bonus, Find grade combinations. Grade Explorer is separate. AI comparison and Ask AI use catalogue context, not application submission.

### Sparky and Maths Helper buttons

**Location:** /sparky · /maths-helper

Sparky → Ask Sparky composer, Send submits; Cancel request aborts; Clear chat/Clear conversation resets local conversation. Include a limited summary of my study data opts into relevant bounded account context; Study context and privacy explains sharing. Proposed assistant action → Confirm action commits validated change only if account revision still current; Discard proposal cancels. Close Sparky closes dock. Attach timetable photo opens reviewed import flow if available. Maths Helper → Course, Subject, Exam level and Explanation level select tutor context; Equations opens keypad; Send question submits text/photo; ask about a step for explanation. Account changes require explicit action and confirmation, unlike website help.

## Technical and source-generated reference

See [technical manual](website-assistant-technical-manual.md) for audited algorithms and formulas. At each Vite build, `scripts/website-control-reference.ts` enumerates static labelled controls in the public React source and supplies their feature area, component, source line and action hint to Sparky. This is a conservative static index, not an inventory of every runtime state; dynamically generated labels, icon-only controls, and conditional availability need further review. No raw JSX or private records are sent to the assistant.
