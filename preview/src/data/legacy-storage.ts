import { asLegacyStudySnapshot, type LegacyStudySnapshot } from './legacy-snapshot.ts';

const stateKey = 'simple-study-v1';

const keys = {
  state: stateKey,
  owner: `${stateKey}:userId`,
  updatedAt: `${stateKey}:updatedAt`,
  revision: `${stateKey}:cloudRevision`,
  dirty: `${stateKey}:dirty`
} as const;

export type LegacyStudyRead =
  | { status: 'absent' }
  | { status: 'unavailable' }
  | { status: 'invalid' }
  | { status: 'changed-during-read' }
  | { status: 'other-account' }
  | { status: 'unverified-owner' }
  | { status: 'guest-import-required' }
  | {
    status: 'ready';
    snapshot: LegacyStudySnapshot;
    sync: {
      ownerId: string | null;
      updatedAt: number | null;
      cloudRevision: string | null;
      dirty: boolean | 'unknown';
    };
  };

function decodeSnapshot(raw: string): LegacyStudySnapshot | null {
  try {
    return asLegacyStudySnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

function timestamp(raw: string | null) {
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Read the older account-keyed backup independently of the active cache. */
export function readLegacyRecoveryStorage(storage: Pick<Storage, 'getItem'>, verifiedAccountId: string):
  | { status: 'absent' | 'invalid' | 'unavailable' }
  | { status: 'ready'; raw: string; snapshot: LegacyStudySnapshot } {
  try {
    const raw = storage.getItem(stateKey + ':recovery:' + verifiedAccountId);
    if (raw === null) return { status: 'absent' };
    const snapshot = decodeSnapshot(raw);
    return snapshot ? { status: 'ready', raw, snapshot } : { status: 'invalid' };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * Read a legacy browser snapshot for the caller's resolved identity.
 * Passing null selects the guest session. A signed-in caller needs a separate
 * consent flow to import unsigned guest work. This adapter cannot write.
 */
export function readLegacyStudyStorage(storage: Pick<Storage, 'getItem'>, accountId: string | null): LegacyStudyRead {
  try {
    const ownerId = storage.getItem(keys.owner);
    if (ownerId !== null && ownerId !== accountId) return { status: 'other-account' };

    const raw = storage.getItem(keys.state);
    const updatedAt = storage.getItem(keys.updatedAt);
    const cloudRevision = storage.getItem(keys.revision);
    const dirty = storage.getItem(keys.dirty);

    // These keys are separate in the older storage layout. Detect an observed
    // change and let the caller retry after session and sync state settle.
    if (storage.getItem(keys.state) !== raw || storage.getItem(keys.updatedAt) !== updatedAt
      || storage.getItem(keys.revision) !== cloudRevision || storage.getItem(keys.dirty) !== dirty
      || storage.getItem(keys.owner) !== ownerId) {
      return { status: 'changed-during-read' };
    }
    if (raw === null) return { status: 'absent' };
    if (ownerId === null && cloudRevision) return { status: 'unverified-owner' };
    if (ownerId === null && accountId !== null) return { status: 'guest-import-required' };

    const snapshot = decodeSnapshot(raw);
    if (!snapshot) return { status: 'invalid' };
    return {
      status: 'ready',
      snapshot,
      sync: {
        ownerId,
        updatedAt: timestamp(updatedAt),
        cloudRevision: cloudRevision || null,
        dirty: dirty === '1' ? true : dirty === null || dirty === '0' ? false : 'unknown'
      }
    };
  } catch {
    return { status: 'unavailable' };
  }
}
