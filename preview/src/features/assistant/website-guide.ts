import {technicalGuide} from './website-technical-guide.ts';
import {controlGuide} from './website-control-guide.ts';
/** Maintained user-facing product reference. No account data or credentials. */
import {previewTools,previewToolPath,toolAvailable,toolVisible,type PreviewTool} from '../../tools.ts';
import {workspaceRoutes} from '../../workspace-routes.ts';
export type GuideEntry={id:string;title:string;location:string;keywords:string;body:string;lcOnly?:boolean};
export const websiteGuide:readonly GuideEntry[]=[
  {
    "id": "navigation",
    "title": "Dashboard, navigation and search",
    "location": "/",
    "keywords": "dashboard sidebar home search page menu navigation where find feature website overview",
    "body": "Dashboard is the main workspace overview. Use the sidebar to open Tasks, Flashcards, Classes, Timetable, Tests and Exams, Past Papers, Study, Insights, University Tools (LC), Tools, Chat and Fun as available. Search at the bottom of the sidebar finds pages and currently visible tools. Settings is beside Search. A collapsed sidebar shows icons; hover or change Sidebar in Settings. StudyLC is for Leaving Certificate; StudyJC is for Junior Cycle. Some account features require sign-in, and mobile layouts differ."
  },
  {
    "id": "account",
    "title": "Sign-in, profile and school year",
    "location": "Settings > Account and profile",
    "keywords": "login log in sign in signup sign up password google account profile first name surname birthday age year graduation term",
    "body": "Sign in or create an account using the available authentication options; password recovery uses the reset flow. In Settings > Account and profile, edit first name, last name, optional date of birth, year (1st–6th) and school-year start/end. Year helps determine graduation year and exam eligibility; term dates control weekly school scheduling. Save profile edits. Guest work is browser-local and account sync requires verified sign-in; review local imports rather than replacing an existing account. Year rollover is reviewed rather than silently deleting historical work."
  },
  {
    "id": "appearance",
    "title": "Appearance, site colours and sidebar",
    "location": "Settings > Appearance",
    "keywords": "theme dark light colour color accent sidebar expand collapsed hover layout",
    "body": "Appearance offers Light, Dark and Colour. Colour mode uses a custom site accent and initially matches timetable colours. Site colour appears in Colour mode. Sidebar options are Expand on hover (compact until hovered), Always expanded (full labels) and Always collapsed (icons). Subject colours are edited per subject, not via the global site accent."
  },
  {
    "id": "timetable-style",
    "title": "Timetable display styles",
    "location": "Settings > Appearance > Timetable style",
    "keywords": "boxes outline monochrome table periods agenda day subject gantt timeline clock timetable colour color layout",
    "body": "Ten timetable layouts: Boxes (rounded time grid), Outline (bordered cards), Monochrome (one chosen colour), Table (time rows), Periods (school-period indexed), Agenda (daily list), Day view (single day), By subject (grouped classes), Timeline (horizontal bars) and Clock (circular day). Choose a timetable colour in Monochrome mode. Display changes do not move classes or alter their times."
  },
  {
    "id": "school",
    "title": "School selection, periods and schedule matching",
    "location": "Settings > School and study settings; /timetable",
    "keywords": "school period class preset lunch school schedule matching teacher room registration",
    "body": "Choose or change school in Settings; matching period times and presets may load for review. Existing classes and study work are retained. School-managed timetable events use the school's period editor/schedule matching rather than ordinary free-form edits. Review schedule conflicts and changes before applying them. Class details can include teacher/location and notes."
  },
  {
    "id": "study-preferences",
    "title": "Study preferences",
    "location": "Settings > School and study settings > Study preferences",
    "keywords": "intensity light moderate intense points goal preference morning afternoon evening flexible weekday weekend balance session length notes",
    "body": "Study intensity: Light, Moderate or Intense. Preferred time: Morning, Afternoon, Evening or Flexible. Weekday/weekend balance: Weekday, Weekend or Even. Session length: Short, Long or Flexible. Eligible senior students can select a target points band (Under 300, 300–399, 400–499, 500–599, 600+). Add optional free-text preferences, such as keeping Sundays free. These guide recommendations rather than guarantee results. Review and save the dialog."
  },
  {
    "id": "planning-mode",
    "title": "Study planning mode",
    "location": "Settings > School and study settings; /study",
    "keywords": "planning mode engine automatic custom timetable topic by topic subject only nothing self study",
    "body": "Topic by topic plans specific homework/topics; Subject only chooses subjects while the student chooses activities; Nothing leaves study content to the student; My own timetable uses a custom weekly subject/time template. Change mode under school/study settings. A plan uses available study blocks and saved priorities; clashes and protected commitments are not automatically discarded. Existing logs should be preserved when regenerating."
  },
  {
    "id": "notifications",
    "title": "Notifications and accessibility",
    "location": "Settings > Notifications; Settings > Accessibility",
    "keywords": "notification alert permission chat multiplayer browser dyslexia accessible tour speed unread",
    "body": "Study notifications enable browser alerts for important deadlines when permission is granted. Chat notifications enable desktop social alerts where supported; unread badges remain even when disabled. Dyslexia-friendly/slower guided tours give more time to read tour steps, rather than changing academic content. Browser/device permissions may also need to be enabled."
  },
  {
    "id": "flashcard-preferences",
    "title": "Flashcard preferences",
    "location": "Settings > School and study settings",
    "keywords": "audio tts speak terms voice focus mode distractions hide header sidebar flashcards",
    "body": "Flashcard audio uses browser speech for supported modes such as Click Through, Listening and Gravity where available. Flashcard focus mode hides header/sidebar in active sessions to reduce distractions. These settings do not edit the deck or erase progress. Audio may require browser support and user interaction."
  },
  {
    "id": "connections",
    "title": "Connected services: Google, Spotify and Garmin",
    "location": "Settings > Connected services/devices",
    "keywords": "connect integration google calendar classroom tasks drive people spotify premium garmin watch pairing code sync offline",
    "body": "Google connection may offer profile import, recurring calendar activities, Classroom work and Tasks, depending on granted permissions and configuration. Review suggested imports; do not assume signing in with Google automatically enables every integration. Spotify connection supports study playback where configured and requires Premium; disconnect removes the connection. Garmin Watch pairing uses a code in Settings with a compatible installed watch app. Sync while connected; offline availability depends on the watch/app version and cached data. Do not promise live Bluetooth or automatic updates when the phone is off."
  },
  {
    "id": "data",
    "title": "Backup, recovery, sample data and reset",
    "location": "Settings > Data and privacy",
    "keywords": "backup export import restore recover lost missing deleted flashcards offline sync reset sample demo privacy data",
    "body": "Export account backup downloads saved study workspace JSON; separate services such as chat messages or PDF answers are not included. Import a study backup file previews contents; full import is restricted to empty accounts without conflicting device work. Existing accounts can recover selected independent decks. Advanced recovery reviews device/cloud copies and available deck backups; do not overwrite newer records. Add sample week adds fictional planner data to an empty planner. Start over removes timetable events, tasks, holidays and reminders after review, retaining flashcards, grades, notes and subjects. Privacy notice explains data handling. Refresh account data before retrying an unconfirmed save; avoid repeated writes. Sign out under Session."
  },
  {
    "id": "tasks",
    "title": "Homework and project tasks",
    "location": "/tasks",
    "keywords": "homework assignment deadline due task priority online estimate minutes complete reopen delete edit",
    "body": "Open Tasks to add homework or a project with title, subject, deadline, estimated minutes, notes and online/important flags where shown. Mark finished work complete; reopen if necessary. Edit task details or use the delete action to remove a task after reviewing it. Tests belong in Tests and Exams. Subject-linked completion may create an appropriate class reminder. Linked coursework or protected records may require their original editor. Sparky can propose task changes when shared context is enabled."
  },
  {
    "id": "reminders",
    "title": "Reminders",
    "location": "/tasks",
    "keywords": "remind reminder alert bring book time important dismiss date class",
    "body": "Use the Reminders area of Tasks for general reminders: enter text, date, optional time and importance. Edit or dismiss existing reminders. Some timetable occurrences support attached reminders. A reminder appearing in the planner does not guarantee a push notification; browser permission and notification rules apply."
  },
  {
    "id": "timetable",
    "title": "Timetable, calendar, activities and holidays",
    "location": "/timetable",
    "keywords": "timetable calendar schedule recurring weekly class activity sleep meal travel holiday day off supervised study period skip move print",
    "body": "Open Timetable to view days and weeks. Add dated one-off events or recurring weekly events using days and times; choose Class, Activity, Sleep, Meal, Travel or Study as appropriate. Add subject, location/teacher and notes. Self-study and supervised study are distinct; supervised sessions cannot be skipped through ordinary self-study controls. Move eligible occurrences or edit regular series carefully; conflicts and managed school events have safeguards. Add holidays/day off to mark dates away. Review imported timetable photos/text through Sparky before saving. Use available timetable view/export controls; exact controls can differ by surface."
  },
  {
    "id": "study",
    "title": "Study plan, focus timer and learning sessions",
    "location": "/study",
    "keywords": "study session start studying learning engine revise practice timer pomodoro flashcards homework mistakes adaptive plan log",
    "body": "Study is the planning/session workspace. Choose the day and available study block, review planned tasks/topics or subjects, then start a session. Work through offered activities, record time, completion and confidence, and save the session. Planning mode and subject targets influence suggestions. The learning system can use saved study materials, flashcards and past work where available; do not promise a particular activity if there is no suitable source. Focus timer supports adjustable work and break durations where shown. Saved logs feed Insights. If a session is pending, finish/discard it before changing account or refreshing."
  },
  {
    "id": "classes",
    "title": "Classes and subjects",
    "location": "/classes",
    "keywords": "subject class classes add edit level higher ordinary foundation common target weekly minutes colour course topic",
    "body": "Open Classes and select a subject. Subject details include name, curriculum category, level (Higher, Ordinary, Foundation, Common or unspecified where relevant), active/exam-subject status, weekly study target and colour. Class pages organise topics, results, notebook, language wordbank and available course information. Topic states include learning, paused and done; use confidence or difficulty check-ins to indicate how well you know a topic. Subject colour is used by associated class displays. Do not delete/recreate a subject just to change its colour or level."
  },
  {
    "id": "notebook",
    "title": "Subject notebooks, maths pages and whiteboards",
    "location": "/classes",
    "keywords": "notebook note document whiteboard maths page lined margin draw graph equations photo image export print section",
    "body": "Classes > select subject > Notebook/Notes. Create sections to organise pages. Page types are document, maths and whiteboard. Documents support text and available rich formatting, page style (blank/lined) and margins; maths and whiteboard pages offer drawing surfaces, with grid controls for maths. Rename or organise pages without replacing their content. Drawing, images, equations and legacy rich blocks may have separate editors. Selected pages can be printed; available crop/Maths Helper handoffs send only the chosen question after consent. Sparky can create and rename pages or append to plain-text notes, but cannot flatten rich content."
  },
  {
    "id": "wordbank",
    "title": "Language wordbanks",
    "location": "/classes",
    "keywords": "wordbank vocab vocabulary verb conjugation synonyms tense spanish french german irish language photo import translation",
    "body": "Choose a language subject in Classes and open Wordbank. Add foreign-language phrase + English meaning, infinitive + English meaning, or a word with synonyms. Use available learned-tense/conjugation controls and import review for vocabulary photos where supported. Saved verb conjugations belong to their original infinitive. Keep entries within the correct subject; language tools and available modes vary by language."
  },
  {
    "id": "flashcards",
    "title": "Flashcard library, creation and organisation",
    "location": "/flashcards",
    "keywords": "flashcards deck cards create manual import paste quizlet magic notes image pdf ocr folder section subsection drag reorder private",
    "body": "Open Flashcards, select a subject, and choose Create Flashcards. Available creation modes include manual, pasted terms, photo/source extraction, Magic Notes and Quizlet import where offered; review generated/imported cards before saving. Name the deck and choose its subject. Organise decks with folders, sections and subsections; edit terms/definitions, move or reorder cards using the editor. Private decks are distinct from shared/community decks. Use the deck menu for rename, move, visibility and supported actions; deletion is destructive and should be confirmed."
  },
  {
    "id": "card-formats",
    "title": "Flashcard formats and media",
    "location": "/flashcards",
    "keywords": "card format diagram image graph structured cloze music extract audio whole piece list timeline info question answer",
    "body": "The flashcard editor supports plain front/back and additional formats where available, including information, images, diagrams/graphs, structured recall, vocabulary and music/media. Use the format-specific editor for coordinates, images, audio extracts and structured fields; a plain text import does not preserve complex formatting. Music formats can distinguish whole pieces and extracts when supported by the deck/editor. Existing media or incomplete cards should be recovered instead of overwritten."
  },
  {
    "id": "flashcard-study",
    "title": "Studying flashcards and Smart Test",
    "location": "/flashcards",
    "keywords": "smart test test flashcard click through flip swipe recall multiple choice short answer spaced repetition weak cards gravity listening review",
    "body": "Open a deck and choose a study/test mode. Click Through or flip-through reveals the answer and allows self-paced revision; mobile may support swiping. Smart Test and available test modes ask active-recall questions such as multiple choice or typed answers, with format-specific exercises when supported. Review incorrect answers and feedback; saved outcomes can help prioritise weaker material. Use Study all decks if offered for the current subject/library. Resume saved reviews where available; do not assume every card format supports every mode."
  },
  {
    "id": "community",
    "title": "Community decks and sharing",
    "location": "/community",
    "keywords": "community public share published import copy deck report visibility sharing",
    "body": "Browse/search community flashcard decks, inspect a deck before importing it, and save a separate copy to the appropriate subject where supported. Deck sharing and visibility use explicit controls; private decks are not automatically public. Published/shared decks have additional edit/delete safeguards. Report inappropriate content through the available reporting control. Do not share personal or copyrighted material without permission."
  },
  {
    "id": "exams",
    "title": "Tests, Exams, results and official sittings",
    "location": "/tests-and-exams",
    "keywords": "test exam assessment result grade marks percentage official sec timetable marked exam photo christmas mocks summer sitting",
    "body": "Use Tests and Exams for scheduled tests/exams and results, rather than homework. Add or edit supported assessments and exam sittings, then record marks/grades and notes after the exam. Official SEC sittings depend on the released timetable, exam year and selected subjects; never invent dates. Review imported timetable or marked-exam photos before saving extracted data. Check original teacher marks/marking schemes and distinguish estimated AI feedback from confirmed results. Some official or linked entries are protected."
  },
  {
    "id": "papers",
    "title": "Past Papers and marking schemes",
    "location": "/past-papers",
    "keywords": "past papers exam archive sec pdf marking scheme answers annotate zoom recents paper year subject higher ordinary foundation common download",
    "body": "Open Past Papers, choose subject, year, level and paper/language as available. Open the PDF, use its viewer and answer/annotation controls, and choose Marking Scheme to view the matched scheme alongside where supported. Check the printed paper number, component and language before using a suggested scheme. Recent papers let you continue previously opened documents. Use Paper options to open the original PDF; archive loading can be retried or a local archive folder connected. Save/record results via the available workflow; guest/local and account answer storage differ."
  },
  {
    "id": "exam-prep",
    "title": "Exam preparation, marking and mistake practice",
    "location": "/exam-prep",
    "keywords": "exam prep preparation practice mistake notebook ai marking mark question custom mocks questions by topic readiness coursework",
    "body": "Exam-preparation and assessment capabilities vary with the current release and may not be promoted in navigation. Use Past Papers and Tests and Exams for the visible paper and result workflows. Where an AI marking or marked-exam import control is available, review question, student answer, scheme and suggested feedback before saving. Do not claim fully automatic whole-paper marking, question-by-topic indexing, custom mocks or exam readiness are visible just because underlying code exists. Official marks are not replaced by an AI estimate."
  },
  {
    "id": "insights",
    "title": "Insights and progress",
    "location": "/insights",
    "keywords": "insights graph results progress grades study time streak history subject colour performance analytics mastery",
    "body": "Insights displays recorded performance, study history and available subject breakdowns. Select or filter the relevant subject/period where offered. Results depend on saved evidence; missing data is not zero attainment. Subject colours should follow saved subject colours. Use study logs, flashcard reviews and assessment results to populate relevant charts. Do not treat estimated readiness or historical scores as guarantees of future marks."
  },
  {
    "id": "maths-helper",
    "title": "Maths Helper",
    "location": "/maths-helper",
    "keywords": "maths helper solve normal help ultra help equation latex steps tutor physics chemistry applied maths photo crop",
    "body": "Maths Helper is a sign-in-gated AI tutor. Select course (LC/JC), subject and exam level, then choose explanation level: Solve, Normal, Help or Ultra Help. Type a question, use Equations for mathematical structures/functions/constants, or attach a supported photo. Ask follow-up questions about steps. It can help explain exam-style methods, but verify important results and do not assume answers are official marking guidance. Public deterministic calculators are separate."
  },
  {
    "id": "sparky",
    "title": "Sparky and account action tools",
    "location": "/sparky",
    "keywords": "sparky ai assistant chat tool action edit account context confirmation photo timetable help website",
    "body": "Sparky can answer general study and website questions. Website-reference help does not require sharing private study data. Enable the study context option to let it see a bounded summary of relevant saved records. Named actions can propose changes to tasks, reminders, events, holidays, subjects, topics, exam creation, study plans, flashcard decks/folders, notebooks, wordbanks and LC CAO choices in builds that include the expanded registry. Review the resolved action and arguments, then Confirm or Discard. It cannot replace account JSON or claim a change before a confirmed save. One action per response, with bounded card batches. Timetable photo/text import is a separate reviewed flow."
  },
  {
    "id": "university",
    "title": "University Tools directory",
    "location": "/university-tools",
    "keywords": "university college cao courses explorer favourites points application grade target resources compare",
    "body": "StudyLC only. Open University Tools for Course Explorer, College Explorer, Favourites, My CAO list, CAO resources, CAO points calculator, Grades for a points target and Grade Explorer. Course-related comparison and AI features can be reached from the explorer or course pages. The old standalone eligibility checker is retired; use subject-requirement filters in Course Explorer. These are planning tools, not an official application.",
    "lcOnly": true
  },
  {
    "id": "courses",
    "title": "Course Explorer and course research",
    "location": "/university-tools?tab=courses",
    "keywords": "course explorer filter search requirements subject eligibility hide ineligible orange stretch related similar higher lower points research compare dn670",
    "body": "Search by name/code and use available institution, subject, location, level, points and entry-requirement filters. Use saved-subject eligibility filters to hide clearly incompatible courses; unknown requirements need checking. Courses significantly above recorded points may be highlighted as stretch options where that display is available. Open a course for historical admission points, requirements, researched programme sections, related courses, and written comparisons where data exists. Related courses can be similar, higher or lower points. Historical points are not guaranteed future cutoffs. Favourite, Compare (two to four courses), or add to CAO list. Course AI uses catalogue context; research depth differs by course.",
    "lcOnly": true
  },
  {
    "id": "colleges",
    "title": "College Explorer",
    "location": "/university-tools?tab=colleges",
    "keywords": "college university prospectus ranking campus accommodation transport societies sport facilities reviews international",
    "body": "Choose a college to view available location, overview, course counts by NFQ level, subject areas, published rankings with edition/scope, available researched facts and official prospectus/resources. Follow a course to its individual page. Research fields vary by institution; do not invent facilities, reviews or accommodation prices. Verify current fees, housing, dates and course details with the college.",
    "lcOnly": true
  },
  {
    "id": "cao-list",
    "title": "Favourites, CAO lists and resources",
    "location": "/university-tools?tab=cao",
    "keywords": "cao list preference order favourite saved export change of mind restricted dare hear susi application deadline",
    "body": "Favourite courses to shortlist; add them to My CAO list to organise actual preferences. Reorder choices using up/down, remove choices or export the list. Level 8 and Level 6/7 lists are separate; normally ten choices each. Rank in genuine preference order, not by points. This list is not submitted to CAO. CAO resources links to the official handbook, dates/fees, restricted courses, Change of Mind, applications, DARE/HEAR and SUSI. Verify deadlines officially.",
    "lcOnly": true
  },
  {
    "id": "points",
    "title": "CAO points, grades target and Grade Explorer",
    "location": "/university-tools",
    "keywords": "cao points calculator grade target 625 higher maths bonus grade explorer historical results distributions",
    "body": "CAO points calculator totals eligible best six Leaving Certificate subject scores and applicable Higher Maths bonus. Grades for a points target is a separate calculator: enter 0–625, choose whether to include eligible Higher Level Maths bonus, then find example grade combinations; these are not an offer or eligibility check. Grade Explorer shows historical LC grade statistics by available subject/year; use the actual dataset and denominators rather than guessing. Points and requirements are distinct.",
    "lcOnly": true
  },
  {
    "id": "formula",
    "title": "Formula Book",
    "location": "/formula-book",
    "keywords": "formula book tables log tables equations reference formulae constants maths physics chemistry",
    "body": "StudyLC Formula Book provides mathematical/scientific reference material. Use the available contents, search and page navigation/zoom controls. If using an exam, check the official permitted Formulae and Tables edition. Maths Helper is a separate sign-in-gated tutor.",
    "lcOnly": true
  },
  {
    "id": "tools",
    "title": "Study tools directory",
    "location": "/tools",
    "keywords": "tools calculator list available public hidden base tools converter graph calculator simulator",
    "body": "Tools lists the currently visible calculator/reference tools for the current cycle. Search the sidebar or open a tool directly from its card. The registry includes additional implemented tools not currently promoted; do not recommend hidden tools as if they were visible. University-specific calculators also appear under University Tools. The tool catalogue supplied separately reflects current route and visibility rules."
  },
  {
    "id": "chat",
    "title": "Chat rooms and Hello",
    "location": "/chat-rooms",
    "keywords": "chat hello private connections messages dm group global room invite unread refuses connect iframe",
    "body": "Chat opens Hello by default where integrated; use the switcher to change to StudyLC chat when available. Hello is a separate service and may have its own session. StudyLC chat supports available room/direct/group features, invitations, unread badges and attachments for signed-in accounts. The embed must allow the website origin; if it fails, try the provided alternative/open option or StudyLC chat. Do not share passwords or pairing codes."
  },
  {
    "id": "games",
    "title": "Fun, games and Sparky’s Closet",
    "location": "/games",
    "keywords": "fun game games closet coins mascot wardrobe poker solitaire blackjack snake 2048 tic tac toe simon minesweeper wordle crossword connections flappy bird",
    "body": "Open Fun for study-break games and Sparky’s Closet. Games include Texas Hold’em (virtual chips only), Solitaire, Blackjack, Higher or Lower, Snake, 2048, Tic-Tac-Toe, Simon Says, Whack-a-Mole, Minesweeper, Breakout, Flappy Bird, Block Blast, Wordle, Crossword, Connections, Ultimate Tic-Tac-Toe, Word Solitaire, Jelly Busters, Crossy Road and OpenKrillion. Some offer online play, leaderboards or saved progress when connected. Closet lets students customise Sparky using available virtual rewards/items; never imply real-money purchases."
  },
  {
    "id": "feedback",
    "title": "Feedback, help and feature requests",
    "location": "/feature-requests",
    "keywords": "feedback feature request suggestion bug error report help tour walkthrough",
    "body": "Settings > help/feature requests provides Replay Sparky’s tour and View feature requests. Use the visible feedback or request control to describe a bug or suggested change, including the page and what happened. Do not submit passwords, private records or other sensitive material. Requests are not guaranteed to be implemented. Automatic review queues or course research requests should only be described as available if the current interface exposes them."
  },
  {
    "id": "mobile",
    "title": "Mobile, offline and sync",
    "location": "/mobile/",
    "keywords": "mobile phone install pwa offline flashcards sync desktop cache internet app",
    "body": "StudyLC/StudyJC mobile layouts may expose a smaller set of features. Install the web app through supported browser controls if offered. Saved/cached flashcard content and offline edits may be available; AI, archive downloads and online account features usually require connectivity. Reconnect and review Sync offline edits when prompted. A failed sync does not prove data is lost; use recovery options before deleting local copies. Guest data is device-specific."
  }
];
const toolInstructions:Record<PreviewTool,string>={
  "matrix-calculator": "Enter matrices and select a supported matrix operation; check dimensions.",
  "graph-plotter": "Enter functions and adjust viewing range to explore graphs.",
  "probability-distribution": "Select distribution and parameters to compute probabilities/statistics.",
  "chemical-equation-balancer": "Enter a chemical equation with correct formulae and balance coefficients.",
  "differentiation-calculator": "Enter a function to differentiate; check variable and domain.",
  "integration-calculator": "Enter a function and available bounds/options to integrate.",
  "exam-countdown": "Select an exam date to calculate remaining time.",
  "exam-time-allocation": "Enter exam duration, marks and chosen questions to allocate time.",
  "irish-verb-conjugator": "Select an Irish verb and tense/person where supported.",
  "spanish-verb-conjugator": "Select an infinitive, tense and person for conjugations.",
  "bibliography-generator": "Enter source details and select an available citation style.",
  "printable-study-timetable": "Build a study timetable and print/export through the available controls.",
  "circuit-simulator": "Build or adjust a circuit and explore electrical relationships.",
  "ray-diagram-simulator": "Adjust optical setup to explore ray paths and image formation.",
  "economics-simulator": "Change economic parameters and explore model outcomes.",
  "economics-graph-generator": "Create labelled economic diagrams from supported graph types.",
  "physics-virtual-lab": "Adjust virtual experiment inputs and inspect model results.",
  "quadratic-solver": "Enter coefficients a, b and c for ax²+bx+c=0; solve and inspect roots/working.",
  "simultaneous-equation-solver": "Enter coefficients and constants for two linear equations to solve for unknowns.",
  "suvat-calculator": "Enter known motion quantities with consistent units and choose unknown; assumes constant acceleration.",
  "trigonometry-solver": "Enter known triangle sides/angles and solve supported cases; check degrees/radians.",
  "chemistry-calculator": "Select the supported chemistry calculation and enter quantities/units.",
  "significant-figures-calculator": "Enter a number and desired precision; inspect significant-figure rounding.",
  "unit-converter": "Choose unit category, source/target units and value; check dimensions.",
  "word-counter": "Paste text to count words and available text statistics.",
  "statistics-calculator": "Enter numeric data to calculate available descriptive statistics.",
  "periodic-table": "Search/select elements to inspect available atomic facts.",
  "scientific-calculator": "Enter an expression via keypad or keyboard; check angle mode, brackets and order of operations.",
  "cao-points-calculator": "Enter LC grades; calculate eligible best-six points and applicable Higher Maths bonus.",
  "grade-boundaries": "Enter marks/total or percentage and select relevant grading scheme.",
  "study-catch-up-planner": "Enter available study time and workload to explore catch-up plans.",
  "essay-planner": "Organise thesis, arguments and supporting evidence.",
  "pomodoro-timer": "Set focus and break lengths, start/pause/reset as offered.",
  "coursework-deadlines": "Review available coursework dates; verify current official deadlines.",
  "subject-choice-adviser": "Explore subject combinations; confirm requirements with school/college.",
  "cao-eligibility-checker": "Retired standalone tool; use University Tools > Course Explorer subject requirements.",
  "sraith-pictiur-randomiser": "Practise Irish picture sequences using available prompts.",
  "marks-needed-calculator": "Enter marks and target to calculate required remaining marks.",
  "applied-maths-simulator": "Adjust mathematical motion/model parameters and inspect outcomes.",
  "accounting-worksheet": "Generate or practise supported accounting worksheets.",
  "biology-diagram-trainer": "Practise identifying/labeling biological diagrams.",
  "music-interval-trainer": "Practise identifying musical intervals.",
  "music-chord-trainer": "Practise recognising chord types.",
  "music-theory-trainer": "Practise available music theory questions.",
  "oral-practice": "Use supported speaking prompts and practice controls.",
  "listening-practice": "Use available listening prompts/audio controls.",
  "translate": "Enter text, choose source/target languages and translate where service is available.",
  "leaving-cert-grade-explorer": "Explore available historical LC results by subject/year/level; not a prediction."
};
const stop=new Set('a an the to of is are it in on for and or with my me i can do does how what where which why when you your website app studylc studyjc please would could should have has use using about tell want get'.split(' '));
function words(text:string){return [...new Set(text.toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[a-z0-9]+/g)??[])].filter(w=>w.length>1&&!stop.has(w));}
export function guideEntries(brand:'lc'|'jc'):GuideEntry[]{
 const visibleTools=Object.entries(previewTools).filter(([slug])=>toolVisible(slug as PreviewTool,brand)).map(([slug,title])=>title+' ('+previewToolPath(slug as PreviewTool)+')').join('; ');
 const routes=Object.entries(workspaceRoutes).filter(([,route])=>!('lcOnly' in route)||brand==='lc').map(([slug,route])=>route.label+' (/'+slug+')').join('; ');
 return [...[...websiteGuide,...technicalGuide,...controlGuide].filter(entry=>!entry.lcOnly||brand==='lc'),{id:'tool-index',title:'Current visible study tools',location:'/tools',keywords:'all tools calculators list available public visible base directory',body:'Current directory visibility from app registry: '+visibleTools+'. Other implemented tools may be hidden. Maths Helper is separately sign-in-gated.'},{id:'settings-index',title:'Settings sections and options',location:'Sidebar > Settings',keywords:'all settings options preferences list configure settings menu',body:'Settings sections include Account and profile, Appearance, School and study settings, Notifications, Accessibility, Connected services/devices, Help, Data and privacy, and Session. Options include names, date of birth, year and term dates; theme and accents, sidebar and timetable style; school selection, study planning mode, intensity, time of day, weekend balance, session length, eligible points target and notes, flashcard audio/focus mode; study/chat notifications; slower tours; connected services; backup/recovery, sample data/reset, privacy, refresh and sign out. Not all options appear on every device or in guest mode.'},{id:'route-index',title:'Registered website pages',location:'Sidebar and Search',keywords:'all pages sitemap navigation page list features overview website',body:'Registered routes (not every route is promoted): '+routes},...Object.entries(previewTools).filter(([slug])=>toolAvailable(slug as PreviewTool,brand)).map(([slug,title])=>{
  const tool=slug as PreviewTool,visible=toolVisible(tool,brand);
  return {id:'tool-'+slug,title,location:visible?previewToolPath(tool):'Not in current public tool directory',keywords:slug.replaceAll('-',' ')+' calculator tool '+title,body:(visible?'Visible tool. ':'Implemented but currently hidden from the public tools directory; do not suggest as a visible feature. ')+toolInstructions[tool]};
 })];
}
export type GuideExcerpt=Pick<GuideEntry,'id'|'title'|'location'|'body'>;
type ControlRow={label:string;kind:string;area:string;location:string;component:string;line:number;action:string;lcOnly?:boolean};
declare const __STUDY_CONTROL_REFERENCE__:readonly ControlRow[];
export function controlReference(brand:'lc'|'jc',rows:readonly ControlRow[]=typeof __STUDY_CONTROL_REFERENCE__==='undefined'?[]:__STUDY_CONTROL_REFERENCE__):GuideEntry[]{
 return rows.filter(row=>brand==='lc'||!row.lcOnly).map((row,i)=>({id:'control-'+i,title:row.label,location:row.location+' > '+row.component,keywords:row.label+' '+row.area+' '+row.component.replace(/([a-z])([A-Z])/g,'$1 $2'),body:row.kind+' control in '+row.area+'. '+row.action+' Static source location: '+row.component+'.tsx:'+row.line+'. Only present when the surrounding view and permissions allow it; exact rendered position is not guaranteed.'}));
}
/** Retrieve complete small passages, not a whole manual. Follow-up queries may
 * use the immediately previous user question, never account records. */
export function lookupWebsiteGuide(question:string,brand:'lc'|'jc'='lc',previous='',budget=4200):GuideExcerpt[]{
 if(/^(?:hi|hello|hey|hiya|thanks|thank you)[!.?\s]*$/i.test(question.trim()))return [];
 const limit=Math.max(0,Math.min(6000,budget)),query=words(question),prior=words(previous);
 const broad=/\b(?:all|every|list|overview|features|what can|what does|what is on)\b/i.test(question)&&/\b(?:website|site|app|studylc|studyjc|features|tools|settings|pages)\b/i.test(question);
 const follow=/\b(?:it|that|this|those|them|there|also)\b/i.test(question)||query.length===0;
 const technical=/\b(?:formula|formulas|algorithm|algorithms|logic|background|weights|weighting|calculate|calculation|priority|prioritise|prioritize|score|scheduling|fsrs|spaced|mathematics|equations)\b/i.test(question);
 const button=/\b(?:button|buttons|click|press|tap|where|control|controls|toggle|switch|menu|setting|settings|field|option|options)\b/i.test(question);
 const controlRows=button&&!technical?controlReference(brand):[];
 const rows=[...guideEntries(brand),...controlRows].map(entry=>{
  const title=words(entry.title),keys=words(entry.keywords),body=words(entry.body);
  const score=(terms:string[])=>terms.reduce((sum,w)=>sum+(title.includes(w)?8:0)+(keys.includes(w)?4:0)+(body.includes(w)?1:0),0);
  const match=score(query);
  const extra=technical&&technicalGuide.some(item=>item.id===entry.id)&&match>0?14:button&&entry.id.startsWith('controls-')&&match>0?8:entry.id.startsWith('control-')?Math.max(-12,query.filter(w=>title.includes(w)).length*5-12):0;
  return {entry,score:match+extra+(follow?score(prior)*0.45:0)+(broad&&['navigation','route-index','tools','university'].includes(entry.id)?18:0)+(broad&&/\b(?:settings|preferences)\b/i.test(question)&&entry.id==='settings-index'?45:0)+(broad&&/\b(?:tools|calculators)\b/i.test(question)&&entry.id==='tool-index'?45:0)};
 }).filter(row=>row.score>0).sort((a,b)=>b.score-a.score||a.entry.id.localeCompare(b.entry.id));
 const out:GuideExcerpt[]=[];
 for(const {entry} of rows){
  if(out.length>=8)break;
  const item={id:entry.id,title:entry.title,location:entry.location,body:entry.body};
  if(JSON.stringify([...out,item]).length<=limit)out.push(item);
 }
 return out;
}
