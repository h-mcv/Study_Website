import { NativeButton, NativeInput, NativeTextArea } from '../../ui/native-controls';
import { useId, useState, useSyncExternalStore } from 'react';
import { type createDraftRecovery } from './draft-recovery.ts';
import { type DraftInspection } from './legacy-draft-inspection.ts';
import { LegacyBoardPreview } from './LegacyBoardPreview.tsx';

type Props = {
  recovery: ReturnType<typeof createDraftRecovery>;
  subjectId: string;
  accountReviewAvailable: boolean;
};

function DraftInspectionView({ inspection, back }: { inspection: DraftInspection; back: () => void }) {
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<string | null>(null);
  const image = selectedImage === null ? null : inspection.images[selectedImage];
  const groups = [
    { label: 'Saved cards', cards: inspection.cards },
    { label: 'Cards prepared for review', cards: inspection.reviewedCards }
  ];
  return (
    <>
      <h3>{inspection.topic || 'Untitled draft'}</h3>
      <p>Use the existing flashcard editor to continue editing this draft.</p>
      {groups.map(({ label, cards }) => cards.length > 0 && (
        <section key={label}>
          <h4>{label}</h4>
          <ul>
            {cards.map((card, index) => (
              <li key={index}>
                <strong>{card.type === 'graph' ? 'Graph card' : card.front || 'Saved card'}</strong>
                {card.type === 'graph' && card.front && <p>{card.front}</p>}
                {card.back && <p>{card.back}</p>}
                {card.notes && <p>{card.notes}</p>}
                {card.parts !== null && <p>{card.parts} saved diagram {card.parts === 1 ? 'element' : 'elements'}.</p>}
                {card.parts !== null && (
                  selectedBoard === label + index ? <LegacyBoardPreview board={card.board} /> : (
                    <NativeButton type="button" onClick={() => setSelectedBoard(label + index)}>View diagram</NativeButton>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {inspection.notes && <label>Saved notes <NativeTextArea value={inspection.notes} readOnly /></label>}
      {inspection.pasted && <label>Pasted text <NativeTextArea value={inspection.pasted} readOnly /></label>}
      {inspection.images.length > 0 && (
        <ul aria-label="Saved images">
          {inspection.images.map((item, index) => (
            <li key={index}>
              {item.url ? (
                <NativeButton type="button" onClick={() => { setSelectedImage(index); setUnreadable(false); }}>
                  View {item.name}
                </NativeButton>
              ) : <>{item.name} is available in the existing editor.</>}
            </li>
          ))}
        </ul>
      )}
      {image?.url && (unreadable ? <p role="status">This saved image could not be displayed.</p> : (
        <img key={selectedImage} src={image.url} alt={image.name} style={{ maxWidth: '100%', height: 'auto' }}
          onError={() => setUnreadable(true)} />
      ))}
      <NativeButton type="button" onClick={back}>Back to backups</NativeButton>
    </>
  );
}

export function DraftRecoveryEditor({ recovery, subjectId, accountReviewAvailable }: Props) {
  const state = useSyncExternalStore(recovery.subscribe, recovery.getSnapshot);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Flashcard draft recovery</h2>
      {state.status === 'locked' ? <p role="status">Waiting for the study session.</p> : (
        <>
          {accountReviewAvailable && (
            <NativeButton type="button" onClick={() => void recovery.reviewAccount(subjectId)}>Find my drafts</NativeButton>
          )}
          <NativeButton type="button" onClick={() => void recovery.reviewUnowned(subjectId)}>Review unowned backups</NativeButton>
        </>
      )}
      {state.status === 'loading' && <p role="status">Reading backups…</p>}
      {state.status === 'unavailable' && <p role="alert">Backups could not be read.</p>}
      {state.status === 'review' && (
        <>
          {state.unowned && <p>These backups have no account tag. Restore only your own work.</p>}
          {state.partial && <p role="status">Some backups could not be read.</p>}
          {state.drafts.length ? (
            <ul>
              {state.drafts.map(backup => (
                <li key={backup.id}>
                  <NativeButton type="button" onClick={() => recovery.restore(backup.id)}>
                    Restore {typeof backup.snapshot.topic === 'string' && backup.snapshot.topic ? backup.snapshot.topic : 'untitled draft'}
                  </NativeButton>
                </li>
              ))}
            </ul>
          ) : !state.partial && <p>No backups found for this subject.</p>}
        </>
      )}
      {state.status === 'unsupported' && (
        <>
          <p role="alert">This draft needs the existing flashcard editor. Its backup is still available there.</p>
          <NativeButton type="button" onClick={recovery.back}>Back to backups</NativeButton>
        </>
      )}
      {state.status === 'inspection' && (
        <DraftInspectionView key={state.inspection.id} inspection={state.inspection} back={recovery.back} />
      )}
      {state.status === 'editor' && (
        <fieldset key={state.draft._backupId}>
          <legend>Restored draft</legend>
          <p>Edits here stay in this preview.</p>
          <label>Topic <NativeInput defaultValue={state.draft.topic} /></label>
          {state.draft.cards.map((card, index) => (
            <fieldset key={index}>
              <legend>Card {index + 1}</legend>
              <label>Front <NativeTextArea defaultValue={card.front} /></label>
              <label>Back <NativeTextArea defaultValue={card.back} /></label>
            </fieldset>
          ))}
          <NativeButton type="button" onClick={recovery.back}>Back to backups</NativeButton>
        </fieldset>
      )}
    </section>
  );
}
