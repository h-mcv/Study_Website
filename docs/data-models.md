# Data models

The [data inventory](migration/data-inventory.md) records current storage and source ownership. Existing user, deck, card, draft, review, task and paper-answer identifiers are compatibility contracts.

Before migrating a storage domain, record the browser key or server table, actor and authorisation boundary, validated format and versions, lifecycle, caller surfaces and failure semantics. Capture representative old-format records using synthetic values. Verify backward reads, targeted retryable writes, origin and ownership isolation, conflicts, offline recovery and rollback before giving migrated code write ownership.

The logical educational entities in the master specification are proposals for later phases. No new persisted format or database migration was introduced in this checkpoint.

## Phase 02 read-only compatibility boundary

`preview/src/data/legacy-storage.ts` reads the existing `simple-study-v1` browser snapshot and its legacy sync metadata through a `getItem` port. A caller supplies the resolved account ID or explicitly requests the guest snapshot. The adapter reports absent, unavailable, invalid, observed concurrent change, different owner and required guest import separately. A missing payload with leftover metadata is invalid. The reader checks ownership before reading the payload and preserves unknown fields, damaged nested deck payloads and IDs. LocalStorage keys are separate, so the double read detects observed changes. Server-side revision checks protect cloud writes.

`legacy-cloud-state.ts` reads through an injected authenticated transport. A cloud row is accepted only with the requested `user_id`, a readable legacy snapshot, and a valid `updated_at` revision. The revision is retained exactly. The caller cancels an outstanding request on session change. Null data in an otherwise successful result is the only empty-row signal. `supabase-study-reader.ts` adapts the existing client through a narrow read-only interface. The query projects `user_id`, `updated_at` and `state`, filters by the resolved user and passes an abort signal. A new read cancels the last read on the same adapter. The consumer calls `cancel()` on sign-out or session invalidation. Existing server RLS remains authoritative. [Supabase cancellation](https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal) and [optional-row reads](https://supabase.com/docs/reference/javascript/maybesingle).

These adapters have no write operations and are exercised with synthetic fixtures. The isolated test fixtures instantiate the verified session and the public preview shell stays disconnected from account data. The legacy inline app remains the single owner of production writes. Hosted staging, full conflict reconciliation and media recovery remain open.

## Isolated session and recovery wiring

`preview/src/data/study-session.ts` binds the read ports to one injected Supabase auth client. A restored session or auth event proposes a candidate account. A matching `getUser()` result is required before reading that account's local or cloud data. A failed restore or verification differs from confirmed guest access. Account changes, sign-out, password recovery and disposal invalidate outstanding data requests. No session tokens are exposed to consumers. The password-recovery state remains separate until the eventual reset flow is integrated. [Supabase session retrieval](https://supabase.com/docs/reference/javascript/auth-getsession) and [auth events](https://supabase.com/docs/reference/javascript/auth-onauthstatechange).

### Offline identity and reconnect

`study-connectivity.ts` adapts browser online and offline events to the isolated session. A tab that starts offline withholds account data until it can verify identity. If a previously verified tab loses connectivity, the session discards the cloud baseline and exposes only the current account's tagged local read. The local read retains its dirty flag and can report missing, invalid or foreign data. Account changes and explicit sign-out clear private state while offline. A confirmed guest may continue using unowned local data.

Reconnect starts identity verification and a fresh cloud read. The browser's online signal is a reason to check connectivity and identity. Successful verification and an eligible cloud state are still required for writes. Reconnect leaves the local bytes and dirty flag intact and never queues a retry or replays an earlier command.

`study-recovery.ts` compares a verified account's dirty browser copy with its account copy. It distinguishes identical data, changes based on the exact current revision, and divergent copies. JSON object order is ignored and array order remains significant. The recovery panel offers an explicit local download after rechecking the account, reviewed payload and local revision. The source bytes and sync markers stay in browser storage, and the account row remains available separately.

### Older recovery copies

The legacy account-keyed `simple-study-v1:recovery:<account-id>` slot can be inspected and downloaded independently of the active device copy. A verified account can review its slot offline. Export checks the exact stored bytes and current account again after inspection.

`study-history.ts` reads the existing `study_state_history` table through its owner-scoped read policy. It lists ten metadata records per page ordered by ID and requests the payload only after the student chooses a backup. The selected ID, owner and snapshot time are validated, and pending reads are cancelled on account changes. Downloading an older account copy leaves the current account and device data intact.

`study-deck-backup-recovery.ts` uses each scoped backup handle to offer eligible decks for explicit selection. It shares the guest-copy checks for identity collisions, tombstones, subject placement and linked review work. Restored decks retain their IDs and start private. The command confirms the current revision, source and clean local baseline before appending just the selected decks. Its existing guarded RPC rejects a concurrent update.

`study-shared-copies.ts` adds read-only recovery assessment for Community copies and legacy shared sets owned by the verified account. It fetches metadata in bounded pages and retrieves the payload on selection. Community records use the original deck ID. Older shared sets use an unambiguous subject and topic match. The viewer reports matching, missing and conflicting cards and keeps the selected source available as a download. It preserves current content and deletion markers.

### Confirmed guest import

`study-guest-import.ts` copies a reviewed unsigned legacy snapshot to a verified empty account after a separate confirmation in the isolated React panel. The command accepts only the current review and rereads browser storage to verify that the contents and ownership still match. A cache with a cloud revision and no owner is treated as unverified. Confirmation sends an insert-only request through the existing guarded RPC. If another tab creates the row first, the command returns a conflict. Copied decks start private and the account copy omits the guest publication markers. The browser copy stays intact after success, conflict or an unconfirmed response.

For an existing account, `deck-copy-reconciliation.ts` offers only independently usable text flashcard decks whose subject ID already exists. It checks stored deck and card IDs, subject and topic collisions, tombstones, publication markers and linked review work. The student explicitly selects decks to append privately. The write preserves account settings, history and existing decks, and it uses the exact verified account revision. Linked, damaged and conflicting decks remain available in the guest source for further reconciliation.

## Revision-guarded preference write

`preview/src/data/study-settings-writer.ts` writes one existing setting, `settings.sidebarMode`, through the deployed-schema `save_study_state` interface. It uses a verified account and a successfully read cloud row, copies the full legacy snapshot, and changes only the requested setting. Preference changes, reviewed backup restores and saved review checkpoints use the same local guard. They require empty local storage or a verified clean cache at the exact revision with equivalent data. The recovery panel can compare and export a same-revision device copy that differs from the cloud even if the dirty marker is absent.

The RPC request includes the exact revision previously read. The server checks the authenticated owner and updates only the matching revision. A null result without an RPC error means a conflict. An exception, error response or invalid receipt means the outcome is unconfirmed. Dispatch consumes the loaded baseline for this writer. Use the session's explicit `refreshAccount()` and review the current cloud state before resubmitting. A response that arrives after the account or baseline changes is ignored by the caller. The in-flight database operation may still have committed under its original authorised account. The prototype is exercised in isolation. The legacy inline app still owns production writes.

## Typed legacy draft recovery

`preview/src/data/legacy-draft-reader.ts` reads the existing `studyWebsiteFlashcardDrafts` database and `fc-draft-backup:` localStorage keys. It accepts a subject ID, an account scope or explicit unowned-recovery scope, and an abort signal. Account reads include only matching tagged backups. Older untagged backups remain available through the separate recovery scope. The service keeps complete legacy records and their IDs, chooses the newest copy of a duplicate ID and reports partial results for unreadable backups. It aborts implicit IndexedDB creation when the old database is absent.

The isolated draft recovery controller uses the verified study session to scope account review. Verified accounts and confirmed guests can explicitly review unowned backups. When identity changes, the controller cancels pending reads and discards the displayed list and editor state.

The React recovery fixture restores manual drafts with term cards. It copies the complete snapshot, including backup and card IDs and unknown fields. The inspection view also shows saved structured card text, diagram element counts, notes and inline raster image previews. Unsupported attachments and editable structured payloads remain in the original backup for the legacy editor. Image previews require a student action and validate the inline type and signature. Edits in the fixture are temporary and recovery leaves both storage sources intact. The legacy editor remains the only draft writer.

## Legacy flashcard library projection

`preview/src/features/flashcards/legacy-library.ts` exposes deck IDs and card IDs in stored order while retaining each original record. It distinguishes a missing collection, an invalid collection and a valid empty collection. Duplicate IDs, malformed entries and missing cards in previously published or flagged decks are returned as recovery cases. Other decks and cards remain available. Identification validates record identity. Card-type rendering and recovery writes need separate validation and ownership.

## Spaced repetition scheduling

`preview/src/features/flashcards/review-scheduling.ts` extracts the existing per-question scheduling transition from both inline apps. It takes the question, review session ID, answer score and review time, then returns the updated question record with its original ID, source references and unrelated fields intact. It keeps existing scoring thresholds, session streaks, retry intervals and mastery rules. Legacy consumers continue to handle answer marking, question generation, review history, session progression and persistence.

`review-outcome.ts` applies an already graded response to the existing question, session and history shapes. The history entry uses the original question, card, deck and study session IDs. Scheduling uses the existing review session ID. The transition retains the legacy 2,500-entry history limit and preserves unknown fields in the retained records. Storage and sync stay outside this transition.

## Saved study session recovery

`preview/src/features/flashcards/legacy-review-sessions.ts` projects `flashcardLearning.activeSession` and `savedSessions` using deck and question IDs from the same stored copy. It preserves the queue and retry queue order, cursor, original review ID and pending answer. As in the legacy reader, the active session takes precedence over a paused entry with the same ID. Ambiguous question IDs, missing decks or card references and invalid cursors require recovery. A broken reference leaves the original record and answer available together for inspection.

The isolated React view starts with the device copy when both sources are readable and lets the student switch to the verified account copy. It shows saved text, matched timeline order, positional diagram labels and saved multiple-choice selections. A bound drawing displays its element count and explanation. Unlinked answers appear separately. Drawing contents, scheduling history and unknown fields stay in the original snapshot. The legacy player owns full structured editing and session advancement.

`legacy-board.ts` draws saved whiteboard shapes on the original 1000 × 640 canvas for both the draft and the review recovery views. The parser validates coordinates, colors and supported shape types. Embedded raster images pass the same inline type and signature checks as recovered draft photos. The preview keeps source records intact and exposes drawing labels as text.

## Review checkpoint and marking

`review-checkpoint.ts` binds a saved question and pending answer to the current verified cloud revision. A checkpoint accepts only an ungraded cursor and blocks dispatch when current browser storage has a dirty or incompatible copy. The guarded RPC updates the question, session and history together. A lost receipt or revision conflict requires a fresh read. The history entry's generated ID remains available to look for after refresh.

The isolated review fixture offers marking on the account copy for short answers and definitions and requires a separate save action. `study-ai-json.ts` uses the existing `ai-chat` edge endpoint with bounded text and a response decoder. The short-answer adapter sends the prompt, model answer, rubric and saved response. It validates the returned score and feedback before the preview can display a mark. Account changes or explicit cancellation discard pending results. Server-side provider selection and budgets remain the existing edge function's responsibility.
