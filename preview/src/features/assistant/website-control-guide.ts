import type {GuideEntry} from './website-guide.ts';
/** Hand-reviewed control journeys complement the generated static inventory. */
export const controlGuide:readonly GuideEntry[]=[
  {
    "id": "controls-navigation",
    "title": "Dashboard and sidebar controls",
    "location": "/",
    "keywords": "button sidebar dashboard search settings close navigation",
    "body": "Sidebar → select page icon/name to navigate. Search (bottom sidebar) opens Search pages and tools; type a page/tool name then select a result, or Close/Escape to dismiss. Settings opens grouped settings dialog; close after saving pending profile edits. Navigation may be collapsed to icons. Dashboard is home. Account-specific sections can be gated; don't tell a student to open admin tools."
  },
  {
    "id": "controls-settings",
    "title": "Settings controls and effects",
    "location": "Settings",
    "keywords": "button setting change profile save refresh edit privacy appearance settings reset backup",
    "body": "Account and profile: First name, Last name, Date of birth, Year and Term starts/ends are editable fields; save applies reviewed profile changes. Refresh account data reloads verified state, not a reset. Appearance buttons Light/Dark/Colour select theme; Site colour picks accent in Colour mode. Timetable style buttons choose one of ten layouts; Timetable colour applies to Monochrome. Sidebar choices affect navigation width. School → Choose your school/Change school opens selection/review. Study preferences opens choices for intensity, time of day, weekend balance, session length, target and notes. Notifications, flashcard audio, focus mode and accessibility are toggles; ? opens explanatory help; permissions may be required. Replay Sparky's tour restarts walkthrough. Export account backup downloads saved study JSON; Import a study backup file previews selected file; Advanced recovery compares available copies. Add sample week and Start over require review. View privacy notice expands notice; Sign out ends session after pending changes are protected."
  },
  {
    "id": "controls-timetable",
    "title": "Timetable buttons and event editor actions",
    "location": "/timetable",
    "keywords": "button add to timetable print save pdf edit periods delete this time delete series edit this time edit series teacher notes holiday dates away",
    "body": "Timetable → Weekly pattern shows recurring schedule; This week's schedule shows dated occurrences. Add to timetable opens event creation; select event type, subject, dates/days, times and other details, then save. Select an event to see contextual actions: Edit this time changes a single occurrence, Edit series changes recurrence, Delete this time removes/skips that occurrence, Delete series removes eligible series. Managed school events expose Edit teacher or notes rather than unrestricted edits. Edit periods opens school-period editor. Dates away → Add holiday or day off opens name/start/end/type fields; Save dates records the range. Print timetable / Print / Save as PDF opens printable output. Close/Cancel dismiss without committing pending edits. Actions depend on protection, ownership and occurrence type."
  },
  {
    "id": "controls-study",
    "title": "Study page controls and session logging",
    "location": "/study",
    "keywords": "button start study mode today previous next day log this save build my timetable add study block how this works mistake notebook",
    "body": "Study → Previous day/Next day navigate dated plans, Today returns to current date. How this works opens the guidance, Got it closes. Build my timetable appears for custom mode and opens weekly subject/time allocation. Add a study block creates a timetable study slot when none are eligible. Start Study Mode opens the available guided session. Log this opens the actual study entry; edit What did you actually study?, then Save or Cancel. Logging time is not proof of mastery and doesn't complete work automatically. Mistake notebook opens the available saved-mistake view. Session-specific controls appear according to activity type and current review state; no one universal sequence of buttons."
  },
  {
    "id": "controls-classes",
    "title": "Classes and topic controls",
    "location": "/classes",
    "keywords": "button search subjects new topic add topic rename complete pause return to learning delete topic details difficulty",
    "body": "Classes → Search subjects filters subjects; select one to open subject workspace. New topic/Topic name/Add topic create a class topic. Topic details and difficulty expands evidence/rating controls. Rename opens name edit; Save name commits, Cancel discards. Complete marks learning status done, Pause pauses, Return to learning reactivates; Delete removes eligible selected topic after review. These affect planning eligibility but do not by themselves prove mastery. Back to Classes/All subjects returns to subject list. Syllabus tracker, Oral practice and Listening practice appear only where applicable and available."
  },
  {
    "id": "controls-flashcards",
    "title": "Flashcard creation, editor and recovery controls",
    "location": "/flashcards",
    "keywords": "button create flashcards add card deck privacy share import shared set recover draft smart test manual magic notes",
    "body": "Flashcards → subject/deck → Create Flashcards opens the creation modal and source modes. Manual creates terms/cards; paste/import/extraction creates a reviewable draft, not automatic publication. Add card opens individual card editor. Select deck and use its contextual actions for deck name, subject, folders, sections, reorder, visibility and supported formats. Share flashcard deck / Deck privacy control publishing or access; Import shared set creates a reviewed copy. Recover flashcard drafts opens available device recovery. Close dismisses modal subject to unsaved-work checks. Study modes depend on deck type: Click Through reveals answers, Smart Test asks questions and records outcomes when supported. Do not equate imported cards with independently recalled knowledge."
  },
  {
    "id": "controls-papers",
    "title": "Past Papers browsing, viewer and result controls",
    "location": "/past-papers",
    "keywords": "button open marking scheme paper options browse papers record results recent papers continue retry archive connect folder question marking",
    "body": "Past Papers → select subject → year/paper row → Open loads PDF. Open marking scheme opens scheme directly; Marking Scheme opens or toggles suggested paired scheme. Paper options contains Possible marking schemes selector, original PDF link and Mark a question from this paper when available. Choose correct language/component and verify printed identity. Browse papers returns to archive; Record results opens result workflow. Recent papers → Continue reopens a recent document. Connect a folder/Change folder selects local archive files; Retry archive repeats failed load without altering account data. Viewer/answer/marking controls may differ by release and authentication."
  },
  {
    "id": "controls-university",
    "title": "University Tools buttons, filters and details",
    "location": "/university-tools",
    "keywords": "button course explorer college explorer favourite compare add cao list filter related higher lower grades target find combinations export list",
    "body": "University Tools → Course Explorer lists courses; open name/code for details. Favourite star toggles saved status. Compare adds/removes course from comparison (2–4); + CAO list adds it to planning choices, On CAO list indicates already added. Entry requirements and About the course sections expose details; expand research headings to read. More requirement details expands reasons. Related courses: Similar courses, Higher points, Lower points select suggestions (higher/lower unavailable for unknown comparable score). College name opens college profile; Back to colleges returns. My CAO list → Find courses, Export list, up/down moves and Remove (confirmed) manage choices. Grades for a points target → Target CAO points, include eligible HL Maths bonus, Find grade combinations. Grade Explorer is separate. AI comparison and Ask AI use catalogue context, not application submission.",
    "lcOnly": true
  },
  {
    "id": "controls-sparky",
    "title": "Sparky and Maths Helper buttons",
    "location": "/sparky · /maths-helper",
    "keywords": "button send confirm discard proposal include limited summary clear chat close sparky equations maths helper solve normal help ultra help",
    "body": "Sparky → Ask Sparky composer, Send submits; Cancel request aborts; Clear chat/Clear conversation resets local conversation. Include a limited summary of my study data opts into relevant bounded account context; Study context and privacy explains sharing. Proposed assistant action → Confirm action commits validated change only if account revision still current; Discard proposal cancels. Close Sparky closes dock. Attach timetable photo opens reviewed import flow if available. Maths Helper → Course, Subject, Exam level and Explanation level select tutor context; Equations opens keypad; Send question submits text/photo; ask about a step for explanation. Account changes require explicit action and confirmation, unlike website help."
  }
];
