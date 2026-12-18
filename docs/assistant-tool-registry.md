# Sparky assistant tool registry

The React assistant sends the model a bounded opt-in projection of the account, not the study-state JSON. The new registry at `preview/src/features/assistant/assistant-tools.ts` defines 58 named actions, exact argument validators, ephemeral record references, relevance-ranked context and adapters to existing deterministic domain commands.

## Flow
1. The student enables study context and requests a change.
2. Sparky sends a limited, relevance-ranked projection, the question, and named tool signatures. No account IDs, raw stored note bodies, existing flashcard contents or full settings are supplied.
3. The model returns `{"reply":"...","proposal":null,"tool":{"name":"rename_task","args":{"task":"t1","title":"New title"}}}`. Unknown names, extra arguments, invalid values and references not shown in the request are rejected.
4. Sparky shows the resolved target and actual arguments. The user confirms or discards the action.
5. The existing account writer checks account identity and source revision and runs the deterministic domain mutation against the latest verified snapshot. The model never produces a replacement snapshot. Invalid, stale or conflicting writes fail rather than replace data.
6. Only a confirmed writer receipt produces a saved message.

## Coverage
Tasks (including individual field changes), reminders, timetable events, dates away, term dates, exam creation, study plans, subject level/colour/weekly targets, topic status/rating/difficulty, notebook sections/pages/text append, vocabulary/verbs/synonyms, private flashcard decks and folders, CAO favourites and choices. CAO writes are restricted to StudyLC.

## Adding tools
Add a named definition and exact validators, resolve reference targets locally, adapt to the existing domain command and add positive, negative and data-preservation tests. Never add arbitrary JSON patch, raw SQL, account replacement, or unrestricted script execution. Do not send private account data merely because a tool exists. Keep the model's output small, and use existing versioned mutation/recovery paths.

## Boundaries
One approved action per response (flashcard creation/import supports a bounded card batch). No autonomous background changes, no model-written database state, no unsupported raw note/board rewriting. Official exams, protected school events, linked records, published decks and rich notes continue to be subject to domain guards. The existing account storage may still serialize the complete snapshot locally; that serialization is performed by application code, not by the model. The registry is designed to be expanded incrementally, not to bypass domain validation.
