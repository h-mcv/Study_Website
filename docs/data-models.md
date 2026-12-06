# Data models

The [data inventory](migration/data-inventory.md) records current storage and source ownership. Existing user, deck, card, draft, review, task and paper-answer identifiers are compatibility contracts.

Before migrating a storage domain, record the browser key or server table, actor and authorisation boundary, validated format and versions, lifecycle, caller surfaces and failure semantics. Capture representative old-format records using synthetic values. Verify backward reads, targeted retryable writes, origin and ownership isolation, conflicts, offline recovery and rollback before giving migrated code write ownership.

The logical educational entities in the master specification are proposals for later phases. No new persisted format or database migration was introduced in this checkpoint.
