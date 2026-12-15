# Automatic SEC examination timetable imports

Live input: `preview/src/features/assessments/official-exam-timetables.json`.
Example: [2026.example.json](2026.example.json). These are selected historical rows from the repository's existing reference timetable, not a complete or independently re-verified SEC transcription. They must never be published as a future schedule.

## Instructions for the AI extracting the next timetable

1. Read the final SEC written examination timetable for each cycle, including all pages, notes and level-specific timings. Do not copy dates from prior years or a provisional schedule.
2. Append one object per cycle and year to the live JSON's `timetables` array. Use the same structure as the example, with `status: "published"`, the verified SEC PDF URL under `https://www.examinations.ie/`, and actual publication date (`YYYY-MM-DD`). Keep `schemaVersion: 1`.
3. Each session has a stable unique `id`, a `subject` equal to the exact taxonomy ID in `preview/src/data/subject-profile.ts`, official `title`, `date` (YYYY-MM-DD), `start` and `end` (24-hour HH:mm, Ireland local time), and `levels` array. Use H, O, F where applicable, or ["common"] for a session that applies regardless of selected level. If levels have different times, create separate rows. Include every paper and separately timed listening exam. Use `optional: true` only for an elective requiring a separate student choice; it is not automatically assigned. For a subject not yet in the taxonomy, flag it for mapping rather than inventing a match. Do not guess missing dates, levels or times.
4. Verify each row against the PDF, check duplicates, dates, source, full coverage and level alternatives. Do not activate sample or provisional schedules. Commit the reviewed JSON to the deployment branch.

The app imports one normal exam period for the student's own cohort and active exam subjects when they open Tests and Exams with a writable account. Matching uses the stable taxonomy and saved level; unknown levels only receive common sessions. All papers are retained under one subject result. No data is added before a matching published timetable exists. Existing state-exam periods for that year are left intact; a repeated load cannot create a duplicate. The current import is one-time: subsequent corrections to an already imported period require a reviewed migration, not an automatic overwrite. Optional electives require separate handling. The account graduation year is the sixth-year year; Junior Cycle is three years earlier.
