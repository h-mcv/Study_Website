import { NativeButton, NativeInput } from '../../ui/native-controls';
import { useState } from 'react';
import { type createDeckBackupRecovery } from '../../data/study-deck-backup-recovery.ts';

type Props = {
  command: ReturnType<typeof createDeckBackupRecovery>;
  source: Parameters<Props['command']['prepare']>[0];
};
type Prepared = Extract<ReturnType<Props['command']['prepare']>, { status: 'ready' }>;

export function BackupDeckRecovery({ command, source }: Props) {
  const [review, setReview] = useState<Prepared['review'] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('');
  const [working, setWorking] = useState(false);

  function prepare() {
    const result = command.prepare(source);
    if (result.status === 'ready') {
      setSelected([]);
      setReview(result.review);
      setFeedback('');
    } else {
      setFeedback('This backup cannot be copied to the current account copy.');
    }
  }

  async function restore() {
    if (!review) return;
    setWorking(true);
    const result = await command.restore(review, selected);
    setWorking(false);
    setReview(null);
    setFeedback(result.status === 'saved' ? 'Selected decks were recovered as private copies.'
      : result.status === 'blocked' && result.reason === 'local' ? 'The browser has unsynced work. Review it before recovering decks.'
      : 'The recovery could not be confirmed. Refresh the account copy before trying again.');
  }

  return (
    <>
      {!review && !feedback && <NativeButton type="button" onClick={prepare}>Find decks to recover</NativeButton>}
      {review && (review.choices.length ? (
        <fieldset disabled={working}>
          <legend>Recover private flashcard copies</legend>
          <ul>{review.choices.map(deck => (
            <li key={deck.id}>
              <label>
                <NativeInput type="checkbox" checked={selected.includes(deck.id)} onChange={event => {
                  const checked = event.currentTarget.checked;
                  setSelected(previous => checked ? [...previous, deck.id] : previous.filter(id => id !== deck.id));
                }} />
                {deck.topic}
              </label>
            </li>
          ))}</ul>
          <NativeButton type="button" disabled={!selected.length} onClick={() => void restore()}>Recover selected decks</NativeButton>
        </fieldset>
      ) : <p>No independent decks can be added from this backup.</p>)}
      {working && <p role="status">Recovering selected decks…</p>}
      {feedback && <p role="status">{feedback}</p>}
    </>
  );
}
