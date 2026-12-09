import { NativeButton } from '../../ui/native-controls';
import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { canReviewStudyDeviceCopy, type createStudyRecovery } from '../../data/study-recovery.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { downloadStudyBackup } from './download-study-backup.ts';

type Props = {
  recovery: ReturnType<typeof createStudyRecovery>;
  session: Pick<ReturnType<typeof createStudySession>, 'subscribe' | 'getSnapshot'>;
};

const descriptions = {
  offline: 'Your device has unsynced study work. Reconnect to compare it with the account copy.',
  'cloud-unavailable': 'The account copy is unavailable. You can still download the device copy.',
  'same-data': 'The device and account copies contain the same study data.',
  'same-revision': 'The copies differ even though the device shows the current account revision.',
  diverged: 'The device work and account copy have different revisions. Both copies are available for recovery.'
};
const directions = { 'device-only': 'Device only', 'account-only': 'Account only', different: 'Different in each copy' };

export function StudyRecoveryPanel({ recovery, session }: Props) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const titleId = useId();
  const [active, setActive] = useState<{
    state: typeof state;
    review: ReturnType<Props['recovery']['review']>;
    invalidated?: boolean;
  } | null>(null);
  const canReview = useMemo(() => (state.status === 'account' || state.status === 'account-offline')
    && canReviewStudyDeviceCopy(state, state.local), [state]);
  if (!canReview) return null;
  const current = active?.state === state ? active : null;
  const review = current?.review;

  function download() {
    if (!review) return;
    const data = recovery.export(review);
    if (data === null) {
      setActive({ state, review: null, invalidated: true });
      return;
    }
    downloadStudyBackup(data, 'studylc-device-recovery.json');
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Unsynced study work</h2>
      <NativeButton type="button" onClick={() => setActive({ state, review: recovery.review() })}>Compare saved copies</NativeButton>
      {current && !review && <p role="status">{current.invalidated
        ? 'The device copy changed. Compare the saved copies again.'
        : 'A readable unsynced device copy is unavailable.'}</p>}
      {review && (
        <>
          <p role="status">{descriptions[review.status]}</p>
          {review.differences.length > 0 && (
            <ul>{review.differences.map(change => (
              <li key={change.domain}>
                {change.domain.replace(/([a-z])([A-Z])/g, '$1 $2')} — {directions[change.kind]}
              </li>
            ))}</ul>
          )}
          <NativeButton type="button" onClick={download}>Download device copy</NativeButton>
        </>
      )}
    </section>
  );
}
