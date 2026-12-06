# Data models

The [data inventory](migration/data-inventory.md) records current storage and source ownership. Existing user, deck, card, draft, review, task and paper-answer identifiers are compatibility contracts.

Before migrating a storage domain, record the browser key or server table, actor and authorisation boundary, validated format and versions, lifecycle, caller surfaces and failure semantics. Capture representative old-format records using synthetic values. Verify backward reads, targeted retryable writes, origin and ownership isolation, conflicts, offline recovery and rollback before giving migrated code write ownership.

The logical educational entities in the master specification are proposals for later phases. No new persisted format or database migration was introduced in this checkpoint.

## Phase 02 read-only compatibility boundary

`preview/src/data/legacy-storage.ts` reads the existing `simple-study-v1` browser snapshot and its legacy sync metadata through a `getItem` port. A caller supplies the resolved account ID or explicitly requests the guest snapshot. The adapter reports absent, unavailable, invalid, observed concurrent change, different owner and required guest import separately. It checks ownership before reading a different account's cached payload. It preserves unknown fields, damaged nested deck payloads and IDs so later, domain-specific readers can interpret or recover them. LocalStorage keys are separate, so the double read detects observed changes and does not provide an atomic transaction.

`legacy-cloud-state.ts` reads through an injected authenticated transport. A cloud row is accepted only with the requested `user_id`, a readable legacy snapshot, and a valid `updated_at` revision. The revision is retained exactly. The caller cancels an outstanding request on session change. Null data in an otherwise successful result is the only empty-row signal. `supabase-study-reader.ts` adapts the existing client through a narrow read-only interface. The query projects `user_id`, `updated_at` and `state`, filters by the resolved user and passes an abort signal. A new read cancels the last read on the same adapter. The consumer calls `cancel()` on sign-out or session invalidation. Existing server RLS remains authoritative. [Supabase cancellation](https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal) and [optional-row reads](https://supabase.com/docs/reference/javascript/maybesingle).

These adapters have no write operations and are exercised with synthetic fixtures. Neither the live routes nor the isolated preview shell instantiate an authenticated transport. The legacy inline app remains the single owner of writes. Guest handover, runtime domain-level normalisation, conflict reconciliation, draft/media recovery and wiring the transport to the verified session manager and testing it against staging remain subsequent tasks.
