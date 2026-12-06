# Data models

The [data inventory](migration/data-inventory.md) records current storage and source ownership. Existing user, deck, card, draft, review, task and paper-answer identifiers are compatibility contracts.

Before migrating a storage domain, record the browser key or server table, actor and authorisation boundary, validated format and versions, lifecycle, caller surfaces and failure semantics. Capture representative old-format records using synthetic values. Verify backward reads, targeted retryable writes, origin and ownership isolation, conflicts, offline recovery and rollback before giving migrated code write ownership.

The logical educational entities in the master specification are proposals for later phases. No new persisted format or database migration was introduced in this checkpoint.

## Phase 02 read-only compatibility boundary

`preview/src/data/legacy-storage.ts` reads the existing `simple-study-v1` browser snapshot and its legacy sync metadata through a `getItem` port. A caller supplies the resolved account ID or explicitly requests the guest snapshot. The adapter reports absent, unavailable, invalid, observed concurrent change, different owner and required guest import separately. It checks ownership before reading a different account's cached payload. It preserves unknown fields, damaged nested deck payloads and IDs so later, domain-specific readers can interpret or recover them. LocalStorage keys are separate, so the double read detects observed changes and does not provide an atomic transaction.

`legacy-cloud-state.ts` reads through an injected authenticated transport. A cloud row is accepted only with the requested `user_id`, a readable legacy snapshot, and a valid `updated_at` revision. The revision is retained exactly. The caller cancels an outstanding request on session change. Null data in an otherwise successful result is the only empty-row signal. `supabase-study-reader.ts` adapts the existing client through a narrow read-only interface. The query projects `user_id`, `updated_at` and `state`, filters by the resolved user and passes an abort signal. A new read cancels the last read on the same adapter. The consumer calls `cancel()` on sign-out or session invalidation. Existing server RLS remains authoritative. [Supabase cancellation](https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal) and [optional-row reads](https://supabase.com/docs/reference/javascript/maybesingle).

These adapters have no write operations and are exercised with synthetic fixtures. Neither the live routes nor the isolated preview shell instantiate an authenticated transport. The legacy inline app remains the single owner of writes. Guest handover, runtime domain-level normalisation, conflict reconciliation, draft/media recovery and wiring the transport to the verified session manager and testing it against staging remain subsequent tasks.

## Isolated session and recovery wiring

`preview/src/data/study-session.ts` binds the read ports to one injected Supabase auth client. A restored session or auth event proposes a candidate account. A matching `getUser()` result is required before reading that account's local or cloud data. A failed restore or verification differs from confirmed guest access. Account changes, sign-out, password recovery and disposal invalidate outstanding data requests. No session tokens are exposed to consumers. The password-recovery state remains separate until the eventual reset flow is integrated. [Supabase session retrieval](https://supabase.com/docs/reference/javascript/auth-getsession) and [auth events](https://supabase.com/docs/reference/javascript/auth-onauthstatechange).

A signed-in consumer can explicitly request a review of unsigned guest work. The snapshot is presented separately and cleared on account changes. The prototype does not import it, remove it from the browser, merge it into the account or write to Supabase. The normal React preview does not instantiate this session service. Verified staging sign-in, offline identity policy, import confirmation and write ownership remain open.

## Revision-guarded preference write

`preview/src/data/study-settings-writer.ts` writes one existing setting, `settings.sidebarMode`, through the deployed-schema `save_study_state` interface. It uses a verified account and a successfully read cloud row, copies the full legacy snapshot, and changes only the requested setting. It rereads local sync metadata at dispatch and blocks if local work is unowned, dirty, unreadable or attached to a different revision. It never writes localStorage. An absent cloud row stays a separate state and this setting command cannot seed it.

The RPC request includes the exact revision previously read. The server checks the authenticated owner and updates only the matching revision. A null result without an RPC error means a conflict. An exception, error response or invalid receipt means the outcome is unconfirmed. Dispatch consumes the loaded baseline for this writer. Use the session's explicit `refreshAccount()` and review the current cloud state before resubmitting. A response that arrives after the account or baseline changes is ignored by the caller. The in-flight database operation may still have committed under its original authorised account. The prototype is exercised in isolation. The legacy inline app still owns production writes.

## Typed legacy draft recovery

`preview/src/data/legacy-draft-reader.ts` reads the existing `studyWebsiteFlashcardDrafts` database and `fc-draft-backup:` localStorage keys. It accepts a subject ID, an account scope or explicit unowned-recovery scope, and an abort signal. Account reads include only matching tagged backups. Older untagged backups remain available through the separate recovery scope. The service keeps complete legacy records and their IDs, chooses the newest copy of a duplicate ID and reports partial results for unreadable backups. It aborts implicit IndexedDB creation when the old database is absent.

The isolated draft recovery controller uses the verified study session to scope account review. Verified accounts and confirmed guests can explicitly review unowned backups. When identity changes, the controller cancels pending reads and discards the displayed list and editor state.

The React recovery fixture restores manual drafts with term cards. It copies the complete snapshot, including backup and card IDs and unknown fields. Other card formats remain available in the legacy editor. Edits in the fixture are temporary and recovery leaves both storage sources intact. The fixture runs in Chromium with synthetic accounts. The legacy editor remains the only draft writer.
