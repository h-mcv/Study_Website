import {useContext} from 'react';
import {NativeButton, NativeInput, NativeSelect} from '../../ui/native-controls';
import {isRecord, type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {DesktopFlashcardContext, type DeckEditorRequest} from './DesktopFlashcards';
import {applyFlashcardCommand, editableFlashcardDecks, type FlashcardCommand} from './flashcard-commands';
import {applyFolderCommand, readFolders} from './folder-commands';
import {readCardFields} from './structured-card-editor';
import type {StudyCard, StudyDeck} from './backup-decks';

type Scope = {key: string; label: string; sectionId: string | null; subId: string | null};
const keyOf = (sectionId: string | null, subId: string | null) => JSON.stringify([sectionId, subId]);
const formats = {
  list: '📋 List', timeline: '🗓 Timeline', info: '📄 Info', graph: '📈 Graph',
  'music-extract': '🎧 Extract', 'music-set-work': '🎼 Set work'
};

export function flashcardSubjectColor(snapshot: LegacyStudySnapshot, id: string | undefined) {
  const subject = (Array.isArray(snapshot.subjects) ? snapshot.subjects : []).find(row => isRecord(row) && row.id === id);
  return isRecord(subject) && typeof subject.color === 'string' && /^#[0-9a-f]{6}$/i.test(subject.color) ? subject.color : 'var(--primary)';
}

export function desktopDeckStatistics(snapshot: LegacyStudySnapshot, id: string, now: number) {
  const result = {total:0, secure:0, due:0};
  for (const deck of Array.isArray(snapshot.flashcardDecks) ? snapshot.flashcardDecks : []) {
    if (!isRecord(deck) || !isRecord(deck.aiQuiz) || !Array.isArray(deck.aiQuiz.questions)) continue;
    for (const question of deck.aiQuiz.questions) {
      if (!isRecord(question) || !Array.isArray(question.sourceRefs)
        || !question.sourceRefs.some(ref => isRecord(ref) && ref.deckId === id)) continue;
      result.total++;
      if (typeof question.successfulSessionStreak === 'number' && question.successfulSessionStreak >= 3 &&
        typeof question.intervalDays === 'number' && question.intervalDays >= 7) result.secure++;
      if (typeof question.dueAt === 'number' && question.dueAt > 0 && question.dueAt <= now) result.due++;
    }
  }
  return result;
}

export function DesktopDeckDetail({deck, snapshot, scopes, scope, count, setScope, close, onFlip, onTest, onInsights, onTutor, onDiagram}: {
  deck: StudyDeck; snapshot: LegacyStudySnapshot; scopes: Scope[]; scope: Scope; count: number;
  setScope: (key: string) => void; close: () => void; onFlip: () => void; onTest: () => void;
  onInsights: () => void; onTutor?: (() => void) | undefined; onDiagram?: (() => void) | undefined;
}) {
  const actions = useContext(DesktopFlashcardContext);
  const writable = actions ? editableFlashcardDecks(snapshot,!actions.offline).find(row => row.raw.id === deck.id) : undefined;
  const complete = !!writable && !actions!.offline && writable.cards.every(card=>card.status==='identified');
  const deletable = complete && writable!.raw.isPrivate===true && !writable!.raw.communitySig &&
    !(Array.isArray(snapshot.settings.communityPublishedIds) && snapshot.settings.communityPublishedIds.includes(deck.id));
  const raw = (Array.isArray(snapshot.flashcardDecks) ? snapshot.flashcardDecks : []).find(row => isRecord(row) && row.id === deck.id);
  const privateDeck = isRecord(raw) && raw.isPrivate === true;
  const folders = (readFolders(snapshot) ?? []).filter(folder => folder.subjectId === deck.subjectId);
  const folderId = folders.find(folder => folder.deckIds.includes(deck.id))?.id ?? '';
  const statistic = desktopDeckStatistics(snapshot, deck.id, Date.now());
  const sections = deck.sections;
  const save = (command: FlashcardCommand) => actions?.save(actions.revision, current => applyFlashcardCommand(current, command,!actions.offline));
  const open = (request: DeckEditorRequest) => actions?.openEditor({...request, deckId: deck.id});
  const confirm = (message: string, command: FlashcardCommand) => {
    if (window.confirm(message)) void save(command);
  };
  function sectionName(section?: {id:string; name:string}, sub?: {id:string; name:string}) {
    if (!writable) return;
    const value = window.prompt(sub || section ? 'Rename to' : 'Section name (e.g. Monopolies)', sub?.name ?? section?.name ?? '');
    if (value?.trim()) void save({
      kind: 'save-section', deckId: deck.id, name: value,
      ...(sub && section ? {parentId: section.id, id: sub.id} : section ? {id: section.id} : {})
    });
  }
  function sectionTools(section: {id:string;name:string}, sub?: {id:string;name:string}) {
    return <span className="fc-secbar fc-section-tools">
      <NativeButton type="button" className="button ghost" onClick={() => setScope(keyOf(section.id, sub?.id ?? null))}>Study this</NativeButton>
      <NativeButton type="button" className="button ghost icon" title="Rename" aria-label={'Rename '+(sub?.name ?? section.name)} disabled={!writable} onClick={() => sectionName(section, sub)}>✎</NativeButton>
      {!sub && <NativeButton type="button" className="button ghost" disabled={!writable} onClick={() => {
        const name = window.prompt('Sub-section name');
        if (name?.trim()) void save({kind:'save-section', deckId:deck.id, parentId:section.id, name});
      }}>+ Sub-section</NativeButton>}
      <NativeButton type="button" className="button ghost danger icon" title="Delete" aria-label={'Delete '+(sub?.name ?? section.name)}
        disabled={!complete} onClick={() => confirm(sub ? 'Remove this subsection? Its cards will remain in the parent section.' : 'Remove this section? Its cards will remain in the deck, without a section.',
          {kind:'delete-section', deckId:deck.id, sectionId:section.id, ...(sub ? {subId:sub.id} : {})})}>🗑</NativeButton>
    </span>;
  }
  let rowNo = 0;
  const showRows = (cards: StudyCard[]) => cards.length > 0 && <div className="fc-listgrid">{cards.map(card => {
    const entry = writable?.cards.find(row => row.status === 'identified' && row.raw.id === card.id);
    const rawCard = entry?.status === 'identified' ? entry.raw : undefined;
    const badge = isRecord(rawCard) && typeof rawCard.type === 'string' && Object.hasOwn(formats, rawCard.type) ? formats[rawCard.type as keyof typeof formats] : null;
    return <div className="fc-listcard" key={card.id}><span className="fc-idx">{++rowNo}</span>
      <div className="fc-listtext">{badge && <span className="pill neutral fc-format-pill">{badge}</span>}<strong>{card.front}</strong><div className="small">{card.back}</div></div>
      {!!sections.length && <NativeSelect className="fc-mini-select" aria-label={'Section for '+card.front}
        disabled={!writable || actions?.offline} value={keyOf(card.sectionId, card.subId)} onChange={event => {
          const selected = scopes.find(option => option.key === event.currentTarget.value);
          if (selected) void save({kind:'place-card', deckId:deck.id, cardId:card.id, placement:{sectionId:selected.sectionId ?? '', subId:selected.subId ?? ''}});
        }}>{scopes.map(option => <option value={option.key} key={option.key}>{option.sectionId ? option.label : 'No section'}</option>)}</NativeSelect>}
      <NativeButton type="button" className="button ghost icon" aria-label="Edit card" title="Edit" disabled={!rawCard || !readCardFields(rawCard)} onClick={() => open({kind:'card',cardId:card.id})}>✏️</NativeButton>
      <NativeButton type="button" className="button ghost danger icon" aria-label="Delete card" disabled={!complete || !rawCard} onClick={() => confirm('Delete this card? Its previous study history will be retained.', {kind:'delete-card', deckId:deck.id, cardId:card.id})}>🗑</NativeButton>
    </div>;
  })}</div>;
  const loose = deck.cards.filter(card => !card.sectionId);
  return <div className="fc-wrap">
    <div className="fc-deck-toolbar"><NativeButton type="button" className="button ghost" onClick={close}>← All decks</NativeButton><NativeButton type="button" className="button ghost" onClick={onInsights}>📊 Deck insights</NativeButton></div>
    <div className="fc-deck-heading" style={{borderTopColor:flashcardSubjectColor(snapshot,deck.subjectId)}}><h1>{deck.topic}</h1><p className="muted">{deck.subject || 'No subject'}</p></div>
    <div className="stats fc-deck-stats">{([['Cards',deck.cards.length],['AI questions',statistic.total],['Secure',statistic.secure],['Due',statistic.due]] as const).map(([label,value]) => <div key={label} className="card stat"><span className="label">{label}</span><span className="value">{value}</span></div>)}</div>
    <section className="card section">
      <div className="row fc-study-actions">
        <NativeButton type="button" className="button primary" disabled={!count} onClick={onFlip}>👀 Flip through</NativeButton>
        <NativeButton type="button" className="button primary" disabled={!count} onClick={onTest}>🧠 Test yourself</NativeButton>
        <NativeButton type="button" className="button ghost" disabled={!complete} onClick={() => open({kind:'manual',manualMode:'edit'})}>✏️ Edit deck</NativeButton>
      </div>
      {!complete&&<p className="small" role="status">{actions?.offline?'Reconnect to edit the whole deck.':'This deck needs complete saved card data before bulk editing.'}</p>}
      <div className="fc-secbar">
        {!!sections.length && <><span className="small">Study:</span><NativeSelect value={scope.key} aria-label="Study" style={{maxWidth:260}} onChange={event => setScope(event.currentTarget.value)}>{scopes.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}</NativeSelect>
          {scope.sectionId && <span className="pill neutral">{count} card{count === 1 ? '' : 's'} in scope</span>}</>}
        <label className="fc-check"><NativeInput type="checkbox" checked={deck.keepOrder} disabled={!complete} onChange={event => void save({kind:'set-deck-order', deckId:deck.id, keepOrder:event.currentTarget.checked})}/> Keep cards in order (don't shuffle)</label>
        <label className="fc-check" title="Private decks are never shown in the Community"><NativeInput type="checkbox" checked={privateDeck} disabled={!actions?.openVisibility} onChange={() => actions?.openVisibility?.(deck.id)}/> 🔒 Private {!privateDeck && <span className="small">(shared in the Community)</span>}</label>
        <NativeButton type="button" className="button ghost" disabled={!writable} onClick={() => sectionName()}>+ Add section</NativeButton>
      </div>
      <details className="fc-more-actions"><summary>Deck options</summary><div className="fc-more-actions-inner">
        <NativeButton type="button" className="button ghost" disabled={!writable} onClick={() => deletable ? actions?.openCreation(deck.subjectId ?? '', deck.id) : open({kind:'card'})}>+ Add cards</NativeButton>
        <NativeButton type="button" className="button ghost" disabled={!complete} onClick={() => open({kind:'diagram'})}>{deck.diagram?.points.length ? '🖼 Edit diagram' : '🖼 Add diagram'}</NativeButton>
        <NativeButton type="button" className="button ghost" disabled={!actions?.share} onClick={() => actions?.share?.(deck.id)}>🔗 Share</NativeButton>
        <NativeButton type="button" className="button ghost" disabled={!onTutor} onClick={onTutor}>💬 Ask Sparky</NativeButton>
        <NativeButton type="button" className="button ghost danger" disabled={!deletable} onClick={() => confirm('Delete this private deck and all its cards? Its existing study history will be retained.',{kind:'delete-deck', deckId:deck.id})}>Delete deck</NativeButton>
        {onDiagram && <NativeButton type="button" className="button ghost" onClick={onDiagram}>Study diagram labels</NativeButton>}
      </div></details>
      {!!folders.length && <label className="row fc-folder-select"><span className="small">Folder:</span><NativeSelect value={folderId} disabled={!actions || actions.offline} onChange={event => {
        const folderId = event.currentTarget.value;
        if (actions) void actions.save(actions.revision,current => applyFolderCommand(current,{kind:'assign-folder',deckId:deck.id,folderId}));
      }}><option value="">No folder</option>{folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</NativeSelect></label>}
    </section>
    {!deck.cards.length && <p className="empty">No cards yet — add some above.</p>}
    {sections.length > 0 && loose.length > 0 && <div className="fc-sec-h"><h3>Unsorted</h3><span className="small">{loose.length}</span></div>}
    {showRows(loose)}
    {sections.map(section => {
      const sectionCards = deck.cards.filter(card => card.sectionId === section.id);
      return <div className="fc-sec-block" key={section.id}><div className="fc-sec-h"><h3>📂 {section.name}</h3><span className="small">{sectionCards.length} card{sectionCards.length === 1 ? '' : 's'}</span>{sectionTools(section)}</div>
        {showRows(sectionCards.filter(card => !card.subId))}
        {section.subs.map(sub => {
          const subCards = sectionCards.filter(card => card.subId === sub.id);
          return <div className="fc-sec-block sub" key={sub.id}><div className="fc-sec-h sub"><h3>{sub.name}</h3><span className="small">{subCards.length}</span>{sectionTools(section,sub)}</div>
            {subCards.length ? showRows(subCards) : <p className="small">No cards here yet.</p>}
          </div>;
        })}
      </div>;
    })}
    {deck.skipped > 0 && <p role="status">Some saved cards need recovery ({deck.skipped}).</p>}
  </div>;
}
