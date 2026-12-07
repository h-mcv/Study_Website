import { useEffect, useMemo, useRef, useState } from 'react';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { type StudySessionState } from '../../data/study-session.ts';
import { createOfflineDeckStore, queueOfflineDeckEdit, reconcileOfflineDeckEdits, type OfflineDeckEdits } from './offline-deck-edits.ts';
import { type SaveAccountChange } from './AccountFlashcardEditor.tsx';

type ReadyCloud = { ownerId: string; revision: string; snapshot: LegacyStudySnapshot };
type Journal = { owner: string; draft: OfflineDeckEdits | null; unavailable?: boolean };

export function useOfflineDeckEdits(brand: 'lc' | 'jc', state: StudySessionState, cloud: ReadyCloud | null) {
  const store = useMemo(() => createOfflineDeckStore(brand), [brand]);
  const warm = useRef<ReadyCloud | null>(null);
  const offline = state.status === 'account-offline' && warm.current?.ownerId === state.accountId ? warm.current : null;
  const owner = cloud?.ownerId ?? offline?.ownerId ?? null;
  const [journal, setJournal] = useState<Journal | null>(null);
  const [notice, setNotice] = useState<{ owner: string; text: string } | null>(null);
  const [working, setWorking] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (cloud) warm.current = cloud;
    else if (['guest', 'auth-unavailable', 'closed', 'password-recovery'].includes(state.status)) warm.current = null;
  }, [cloud, state.status]);

  useEffect(() => {
    if (!owner) return;
    let active = true;
    void store.read(owner).then(draft => { if (active) setJournal({ owner, draft }); },
      () => { if (active) setJournal({ owner, draft: null, unavailable: true }); });
    return () => { active = false; };
  }, [owner, store]);

  const loaded = journal?.owner === owner ? journal : null;
  const pending = loaded?.draft ?? null;
  const reconciled = offline && pending ? reconcileOfflineDeckEdits(offline.snapshot, pending) : null;
  const offlineData = reconciled?.status === 'ready' ? reconciled.snapshot : offline?.snapshot ?? null;
  const offlineAvailable = offline && !!loaded && !loaded.unavailable
    && (!pending || (pending.revision === offline.revision && reconciled?.status !== 'conflict'));

  function message(text: string) {
    if (owner) setNotice({ owner, text });
  }

  async function run(action: () => Promise<boolean>) {
    if (!owner || busy.current) return false;
    busy.current = true;
    setWorking(true);
    try { return await action(); }
    catch {
      message('The device copy could not be updated. Existing saved data is still available.');
      return false;
    } finally { busy.current = false; setWorking(false); }
  }

  async function saveOffline(revision: string, change: StudyMutation) {
    if (!offline || !offlineAvailable || offline.revision !== revision) return false;
    return run(async () => {
      const queued = queueOfflineDeckEdit(offline.ownerId, revision, offline.snapshot, pending, change);
      if ('error' in queued) { message(queued.error); return false; }
      if (!await store.put(offline.ownerId, pending?.id ?? null, queued.draft)) {
        const draft = await store.read(offline.ownerId);
        setJournal({ owner: offline.ownerId, draft });
        message('Another tab changed the device copy. Review it before saving again.');
        return false;
      }
      setJournal({ owner: offline.ownerId, draft: queued.draft });
      message('Saved on this device. Review and sync after reconnecting.');
      return true;
    });
  }

  async function sync(save: SaveAccountChange) {
    if (!cloud || !pending) return false;
    return run(async () => {
      const draft = await store.read(cloud.ownerId);
      if (!draft || draft.id !== pending.id) {
        setJournal({ owner: cloud.ownerId, draft });
        message('Another tab changed the device copy. Review it before syncing.');
        return false;
      }
      const result = reconcileOfflineDeckEdits(cloud.snapshot, draft);
      if (result.status === 'conflict') {
        message('A deck changed elsewhere. The account and device copies have both been kept.');
        return false;
      }
      if (result.status === 'ready' && !await save(cloud.revision, current => {
        const synced = reconcileOfflineDeckEdits(current, draft);
        return synced.status === 'ready' ? { snapshot: synced.snapshot } : { error: 'Refresh and review the saved device copy.' };
      })) return false;
      if (!await store.put(cloud.ownerId, draft.id, null)) {
        const newer = await store.read(cloud.ownerId);
        setJournal({ owner: cloud.ownerId, draft: newer });
        message('The reviewed change is saved. Another device draft is still waiting.');
        return true;
      }
      setJournal({ owner: cloud.ownerId, draft: null });
      message(result.status === 'already-saved' ? 'The account already contains this device copy.' : 'The device copy is synced.');
      return true;
    });
  }

  async function discard() {
    if (!owner || !pending) return false;
    return run(async () => {
      if (!await store.put(owner, pending.id, null)) {
        const draft = await store.read(owner);
        setJournal({ owner, draft });
        message('Another tab changed the device copy. The latest draft is still available.');
        return false;
      }
      setJournal({ owner, draft: null });
      message('Device copy discarded.');
      return true;
    });
  }

  return { offline, offlineData, offlineAvailable, pending, working,
    notice: notice?.owner === owner ? notice.text : '', unavailable: !!loaded?.unavailable, saveOffline, sync, discard };
}
