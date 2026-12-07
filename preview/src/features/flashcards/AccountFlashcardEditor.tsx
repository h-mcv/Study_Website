import { useState } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { applyFlashcardCommand, editableFlashcardDecks, type FlashcardCommand } from './flashcard-commands.ts';

export type SaveAccountChange = (revision: string, change: StudyMutation) => Promise<boolean>;
type Editor = { kind: 'new' | 'rename' | 'card'; revision: string; cardId?: string };

export function AccountFlashcardEditor({ snapshot, revision, save }: {
  snapshot: LegacyStudySnapshot; revision: string; save: SaveAccountChange;
}) {
  const decks = editableFlashcardDecks(snapshot);
  const [deckId, setDeckId] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const deck = decks.find(item => item.raw.id === deckId);
  const cards = deck?.cards.flatMap(card => card.status === 'identified' && (card.raw.type == null || card.raw.type === 'term')
    && card.raw.data == null && card.raw.backHtml == null && typeof card.raw.front === 'string' && typeof card.raw.back === 'string'
    ? [{ id: card.raw.id, front: card.raw.front, back: card.raw.back }] : []) ?? [];
  const card = cards.find(row => row.id === editor?.cardId);
  const subjects: unknown[] = Array.isArray(snapshot.subjects) ? snapshot.subjects : [];

  return (
    <details className="planner-form">
      <summary>Edit private flashcards</summary>
      {!editor && <>
        <button type="button" onClick={() => setEditor({ kind: 'new', revision })}>Create private deck</button>
        {decks.length > 0 && <label>Private deck<select value={deckId} onChange={event => setDeckId(event.currentTarget.value)}>
          <option value="">Choose a deck</option>
          {decks.map(item => <option key={item.raw.id} value={item.raw.id}>{String(item.raw.topic ?? 'Untitled deck')}</option>)}
        </select></label>}
        {deck && <>
          <div className="study-actions">
            <button type="button" onClick={() => setEditor({ kind: 'rename', revision })}>Rename deck</button>
            <button type="button" onClick={() => setEditor({ kind: 'card', revision })}>Add text card</button>
          </div>
          <ul className="planner-list">{cards.map(item => <li key={item.id}>
            <button type="button" onClick={() => setEditor({ kind: 'card', revision, cardId: item.id })}>Edit {item.front}</button>
          </li>)}</ul>
        </>}
      </>}
      {editor && (
        <form className="planner-form" onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const topic = String(fields.get('topic') ?? '');
          const front = String(fields.get('front') ?? '');
          const back = String(fields.get('back') ?? '');
          const command: FlashcardCommand = editor.kind === 'new'
            ? { kind: 'create-deck', topic, subjectId: String(fields.get('subject') ?? ''), front, back }
            : editor.kind === 'rename' ? { kind: 'rename-deck', deckId, topic }
              : { kind: 'save-card', deckId, front, back, ...(editor.cardId ? { cardId: editor.cardId } : {}) };
          if (await save(editor.revision, current => applyFlashcardCommand(current, command))) setEditor(null);
        }}>
          {editor.kind !== 'card' && <label>Deck name<input name="topic" required maxLength={120}
            defaultValue={editor.kind === 'rename' ? String(deck?.raw.topic ?? '') : ''} /></label>}
          {editor.kind === 'new' && <label>Deck subject<select name="subject">
            <option value="">General</option>
            {subjects.map(subject => isRecord(subject) && typeof subject.id === 'string' && typeof subject.name === 'string'
              ? <option key={subject.id} value={subject.id}>{subject.name}</option> : null)}
          </select></label>}
          {editor.kind !== 'rename' && <>
            <label>Card prompt<textarea name="front" rows={2} defaultValue={card?.front} required maxLength={2000} /></label>
            <label>Card answer<textarea name="back" rows={3} defaultValue={card?.back} required maxLength={6000} /></label>
          </>}
          <div className="study-actions">
            <button type="submit">{editor.kind === 'new' ? 'Save private deck' : editor.kind === 'rename' ? 'Save deck name' : 'Save card'}</button>
            <button type="button" onClick={() => setEditor(null)}>Cancel</button>
          </div>
        </form>
      )}
    </details>
  );
}
