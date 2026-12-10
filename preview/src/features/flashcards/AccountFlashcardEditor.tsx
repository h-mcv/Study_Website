import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useRef, useState, type FormEvent } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { applyFlashcardCommand, editableFlashcardDecks, type FlashcardCommand } from './flashcard-commands.ts';
import { buildStructuredCard, cardFormats, readCardFields, type CardFields, type CardFormat } from './structured-card-editor.ts';
import { CardBoardEditor } from './CardBoardEditor.tsx';
import { readDeckSections } from './backup-decks.ts';
import { type BoardAddition } from './legacy-board.ts';
import { inspectMp3, type Recording, type UploadRecording } from './music-file.ts';

import type { createMobileDraftGuard } from '../mobile/draft-leave-guard';

type DraftGuard=ReturnType<typeof createMobileDraftGuard>;
/** A save receipt, not a file upload or a dispatched request, clears the form.
 * An edit made after dispatch keeps the form open even if that write succeeds. */
function useConfirmedEditorSave(guard?:DraftGuard){
 const inflight=useRef(false);
 const [busy,setBusy]=useState(false),[failure,setFailure]=useState('');
 async function run(action:()=>Promise<boolean>){
  if(inflight.current)return false;
  const token=guard?.beginSave();
  if(guard&&!token)return false;
  inflight.current=true;setBusy(true);setFailure('');
  let saved=false;
  try{saved=await action();}
  catch{setFailure('The save was not confirmed. Your open form has been retained.');}
  finally{if(guard&&token)guard.finishSave(token,saved);inflight.current=false;setBusy(false);}
  return saved&&(!guard||!guard.getSnapshot().dirty);
 }
 return {run,busy,failure};
}

export type SaveAccountChange = (revision: string, change: StudyMutation) => Promise<boolean>;
type Editor = { kind: 'new' | 'rename' | 'card' | 'section' | 'import'; revision: string; cardId?: string; sectionId?: string; parentId?: string };
type SectionOption = { label: string; sectionId: string; subId: string };
const field = (form: FormData, name: string) => String(form.get(name) ?? '');

function CardForm({ editor, initial, board, topic, subjects, sections, placement, save, close, cancel, uploadRecording, guard }: {
  editor: Editor; initial: CardFields; board: unknown; topic: string; subjects: unknown[];
  sections: SectionOption[]; placement: number; save: (form: FormData, values: CardFields) => Promise<boolean>; close: () => void; cancel: () => void;
  uploadRecording?: UploadRecording | undefined; guard?:DraftGuard|undefined;
}) {
  const [format, setFormat] = useState(initial.format);
  const [additions, setAdditions] = useState<BoardAddition[]>([]);
  const [picked, setPicked] = useState<{ file: File; duration: number; uploaded?: Recording } | null>(null);
  const [trimStart, setTrimStart] = useState(initial.start || '0');
  const [trimEnd, setTrimEnd] = useState(initial.end);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMessage, setAudioMessage] = useState('');
  const request = useRef(0);
  const submission=useConfirmedEditorSave(guard);
  const music = format === 'music-extract' || format === 'music-set-work';
  const instructions = format === 'timeline' ? 'One event per line. Put a date before a dash.'
    : format === 'info' || music ? 'Start headings with # and points with -. Indent sub-points two spaces.'
      : format === 'list' ? 'Enter one item per line.' : '';
  const label = format === 'graph' ? 'Drawing notes' : format === 'list' ? 'List items' : format === 'timeline' ? 'Timeline events'
    : format === 'info' || music ? 'Notes and headings' : 'Card answer';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(audioBusy||submission.busy)return;
    const form = new FormData(event.currentTarget);
    const confirmed=await submission.run(async()=>{
    let values: CardFields = {
      format, front: field(form, 'front'), back: field(form, 'back'), additions, ordered: form.has('ordered'),
      piece: field(form, 'piece'), composer: field(form, 'composer'), accepted: field(form, 'accepted'),
      marking: field(form, 'marking'), start: field(form, 'start'), end: field(form, 'end')
    };
    if (music && picked && uploadRecording) {
      const sample = buildStructuredCard({ ...values, recording: {
        audioPath: '00000000-0000-0000-0000-000000000000/preview.mp3', audioName: picked.file.name.slice(0, 200),
        durationSeconds: picked.duration
      } });
      if ('error' in sample) { setAudioMessage(sample.error); return false; }
      let recording = picked.uploaded;
      if (!recording) {
        setAudioBusy(true);
        setAudioMessage('');
        try {
          recording = await uploadRecording(picked.file, picked.duration) ?? undefined;
        } catch { recording = undefined; }
        finally { setAudioBusy(false); }
        if (!recording) { setAudioMessage('The recording could not be uploaded.'); return false; }
        setPicked({ ...picked, uploaded: recording });
      }
      values = { ...values, recording };
    }
    return save(form, values);
    });
    if(confirmed)close();
  }

  return (
    <form className="planner-form" onSubmit={submit} onChangeCapture={()=>guard?.markEdited()}>
      <fieldset className="sl-stack" disabled={submission.busy}>
      {editor.kind !== 'card' && <label>Deck name<NativeInput name="topic" required maxLength={120} defaultValue={topic} /></label>}
      {editor.kind === 'new' && <label>Deck subject<NativeSelect name="subject">
        <option value="">General</option>
        {subjects.map(subject => isRecord(subject) && typeof subject.id === 'string' && typeof subject.name === 'string'
          ? <option key={subject.id} value={subject.id}>{subject.name}</option> : null)}
      </NativeSelect></label>}
      {editor.kind !== 'rename' && <>
        {editor.cardId ? <p>{cardFormats[format]}</p> : <label>Card format<NativeSelect value={format} onChange={event => {
          const value = event.currentTarget.value;
          if (Object.hasOwn(cardFormats, value)) setFormat(value as CardFormat);
        }}>
          {Object.entries(cardFormats).filter(([id]) => id !== 'music-extract' || !!uploadRecording).map(([id, name]) =>
            <option key={id} value={id}>{name}</option>)}
        </NativeSelect></label>}
        {sections.length > 1 && <label>Card section<NativeSelect name="section" defaultValue={placement}>
          {sections.map((entry, index) => <option key={index} value={index}>{entry.label}</option>)}
        </NativeSelect></label>}
        {format !== 'music-set-work' && <label>Card prompt<NativeTextArea name="front" rows={2} defaultValue={initial.front} required maxLength={2000} /></label>}
        {music && <>
          <label>Set work or piece<NativeInput name="piece" defaultValue={initial.piece} maxLength={200} required={format === 'music-set-work'} /></label>
          <label>Composer<NativeInput name="composer" defaultValue={initial.composer} maxLength={200} /></label>
          {uploadRecording && <label>MP3 recording<NativeInput type="file" accept=".mp3,audio/mpeg" disabled={audioBusy}
            onChange={async event => {
              const file = event.currentTarget.files?.[0];
              if (!file) return;
              const version = ++request.current;
              setAudioBusy(true);
              setAudioMessage('');
              setPicked(null);
              try {
                const duration = await inspectMp3(file);
                if (version !== request.current) return;
                if (!duration) setAudioMessage('Choose a playable MP3 up to 25 MB.');
                else {
                  setPicked({ file, duration });
                  setTrimStart('0');
                  setTrimEnd(String(Math.floor(duration * 1000) / 1000));
                }
              } catch { setAudioMessage('The recording could not be read.'); }
              finally { if (version === request.current) setAudioBusy(false); }
            }} /></label>}
          {picked && <p>{picked.file.name}</p>}
        </>}
        {format === 'list' && <label className="planner-check"><NativeInput name="ordered" type="checkbox" defaultChecked={initial.ordered} /> Keep answer order</label>}
        {format === 'graph' && <CardBoardEditor board={board} additions={additions} change={change=>{guard?.markEdited();setAdditions(change);}} />}
        {instructions && <p>{instructions}</p>}
        <label>{label}<NativeTextArea name="back" rows={4} defaultValue={initial.back} required={format !== 'graph'} maxLength={20000} /></label>
        {format === 'music-extract' && <>
          <div className="planner-fields">
            <label>Start (seconds)<NativeInput name="start" type="number" step="any" min={0} required value={trimStart}
              onChange={event => setTrimStart(event.currentTarget.value)} /></label>
            <label>End (seconds)<NativeInput name="end" type="number" step="any" min={0} required value={trimEnd}
              onChange={event => setTrimEnd(event.currentTarget.value)} /></label>
          </div>
          <label>Accepted answers, one per line<NativeTextArea name="accepted" rows={3} defaultValue={initial.accepted} maxLength={3000} /></label>
          <label>Marking notes<NativeTextArea name="marking" rows={3} defaultValue={initial.marking} maxLength={3000} /></label>
        </>}
      </>}
      {audioMessage && <p role="status">{audioMessage}</p>}
      {submission.failure&&<p role="status">{submission.failure}</p>}
      <div className="study-actions">
        <NativeButton type="submit" disabled={audioBusy}>{editor.kind === 'new' ? 'Save private deck' : editor.kind === 'rename' ? 'Save deck name' : 'Save card'}</NativeButton>
        <NativeButton type="button" onClick={cancel} disabled={audioBusy||submission.busy}>Cancel</NativeButton>
      </div>
      </fieldset>
    </form>
  );
}

export function AccountFlashcardEditor({ snapshot, revision, save, offline = false, uploadRecording, guard }: {
  snapshot: LegacyStudySnapshot; revision: string; save: SaveAccountChange; offline?: boolean;
  uploadRecording?: UploadRecording | undefined;guard?:DraftGuard|undefined;
}) {
  const decks = editableFlashcardDecks(snapshot);
  const [deckId, setDeckId] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const submission=useConfirmedEditorSave(guard);
  const [importText,setImportText]=useState('');
  const [importError,setImportError]=useState('');
  function openEditor(next:Editor){if(submission.busy||guard?.getSnapshot().saving)return;guard?.markEdited();setImportText('');setImportError('');setEditor(next);}
  function cancelEditor(){
    if(guard&&!guard.canLeave(()=>window.confirm('Discard this unsaved flashcard form?')))return;
    if(guard&&!guard.discard())return;
    setEditor(null);
  }
  const deck = decks.find(item => item.raw.id === deckId);
  const sections = readDeckSections(deck?.raw.sections);
  const choices = [{ label: 'No section', sectionId: '', subId: '' }, ...sections.flatMap(section => [
    { label: section.name, sectionId: section.id, subId: '' },
    ...section.subs.map(sub => ({ label: section.name + ' › ' + sub.name, sectionId: section.id, subId: sub.id }))
  ])];
  const cards = deck?.cards.flatMap((card, index) => card.status === 'identified'
    ? [{ raw: card.raw, index, fields: readCardFields(card.raw) }] : []) ?? [];
  const card = cards.find(row => row.raw.id === editor?.cardId);
  const subjects: unknown[] = Array.isArray(snapshot.subjects) ? snapshot.subjects : [];
  const currentSection = (editor?.parentId ? sections.find(item => item.id === editor.parentId)?.subs : sections)
    ?.find(item => item.id === editor?.sectionId);
  const placement = Math.max(0, choices.findIndex(entry =>
    entry.sectionId === card?.raw.secId && entry.subId === (card.raw.subId ?? '')));
  const submit = (baseline: string, command: FlashcardCommand) => save(baseline, current => applyFlashcardCommand(current, command));
  const unpublished=!!deck&&!deck.raw.communitySig&&!(Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deckId));
  async function removeDeck(){
    if(!deck||offline||!unpublished||!window.confirm('Delete this private deck and all its cards? Its existing study history will be retained.'))return;
    if(await submission.run(()=>submit(revision,{kind:'delete-deck',deckId})))setDeckId('');
  }
  async function removeCard(cardId:string){
    if(!unpublished||offline||!window.confirm('Delete this card? Its previous study history will be retained.'))return;
    await submission.run(()=>submit(revision,{kind:'delete-card',deckId,cardId}));
  }

  return (
    <details className="planner-form" open={offline || !!guard || undefined}>
      <summary>{offline ? 'Edit flashcards offline' : 'Edit private flashcards'}</summary>
      {!editor && <>
        <NativeButton type="button" onClick={() => openEditor({ kind: 'new', revision })}>Create private deck</NativeButton>
        {decks.length > 0 && <label>Private deck<NativeSelect value={deckId} onChange={event => setDeckId(event.currentTarget.value)}>
          <option value="">Choose a deck</option>
          {decks.map(item => <option key={item.raw.id} value={item.raw.id}>{String(item.raw.topic ?? 'Untitled deck')}</option>)}
        </NativeSelect></label>}
        {deck && <>
          <div className="study-actions">
            <NativeButton type="button" onClick={() => openEditor({ kind: 'rename', revision })}>Rename deck</NativeButton>
            <NativeButton type="button" onClick={() => openEditor({ kind: 'card', revision })}>Add card</NativeButton>
            <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision })}>Add section</NativeButton>
            <NativeButton type="button" onClick={() => openEditor({kind:'import',revision})}>Import text pairs</NativeButton>
            {unpublished&&!offline&&<NativeButton type="button" disabled={submission.busy} onClick={()=>void removeDeck()}>Delete private deck</NativeButton>}
          </div>
          {sections.length > 0 && <ul className="planner-list">{sections.map(section => <li key={section.id}>
            <strong>{section.name}</strong>
            <div className="study-actions">
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, sectionId: section.id })}>Rename {section.name}</NativeButton>
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, parentId: section.id })}>Add subsection to {section.name}</NativeButton>
            </div>
            {section.subs.length > 0 && <ul>{section.subs.map(sub => <li key={sub.id}>
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, parentId: section.id, sectionId: sub.id })}>Rename {sub.name}</NativeButton>
            </li>)}</ul>}
          </li>)}</ul>}
          <ul className="planner-list">{cards.map(item => <li key={item.raw.id}>
            <div className="study-actions">
              {item.fields ? <NativeButton type="button" onClick={() => openEditor({ kind: 'card', revision, cardId: item.raw.id })}>Edit {item.fields.front}</NativeButton>
                : <span>{String(item.raw.front ?? 'Unreadable card')} · Original editor</span>}
              {unpublished&&!offline&&<NativeButton type="button" disabled={submission.busy} onClick={()=>void removeCard(item.raw.id)} aria-label={'Delete '+String(item.raw.front??'card')}>Delete card</NativeButton>}
              {([-1, 1] as const).map(step => (
                <NativeButton key={step} type="button" disabled={deck.cards[item.index + step]?.status !== 'identified'}
                  aria-label={`Move ${String(item.raw.front ?? 'card')} ${step === -1 ? 'up' : 'down'}`}
                  onClick={() => void submission.run(()=>submit(revision, { kind: 'move-card', deckId, cardId: item.raw.id, step }))}>{step === -1 ? '↑' : '↓'}</NativeButton>
              ))}
            </div>
          </li>)}</ul>
        </>}
      </>}
      {editor?.kind === 'section' && (
        <form className="planner-form" onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          if (await submission.run(()=>submit(editor.revision, { kind: 'save-section', deckId, name: field(fields, 'name'),
            ...(editor.sectionId ? { id: editor.sectionId } : {}), ...(editor.parentId ? { parentId: editor.parentId } : {})
          }))) setEditor(null);
        }} onChangeCapture={()=>guard?.markEdited()}>
          <fieldset className="sl-stack" disabled={submission.busy}>
          <label>Section name<NativeInput name="name" required maxLength={100} defaultValue={currentSection?.name ?? ''} /></label>
          <div className="study-actions"><NativeButton type="submit">Save section</NativeButton><NativeButton type="button" onClick={cancelEditor}>Cancel</NativeButton></div>
          {submission.failure&&<p role="status">{submission.failure}</p>}
          </fieldset>
        </form>
      )}
      {editor?.kind==='import'&&<form className="planner-form" onSubmit={async event=>{
        event.preventDefault();setImportError('');
        const rows=importText.split(/\r?\n/).filter(line=>line.trim());
        const pairs=rows.map(line=>line.split('\t'));
        if(!rows.length||rows.length>200||pairs.some(pair=>pair.length!==2||!pair[0]?.trim()||!pair[1]?.trim())){setImportError('Use one prompt and answer separated by a tab on each line (up to 200 pairs).');return;}
        const form=new FormData(event.currentTarget),selected=choices[Number(field(form,'section'))];
        if(await submission.run(()=>submit(editor.revision,{kind:'import-terms',deckId,cards:pairs.map(pair=>({front:pair[0]!,back:pair[1]!})),...(selected?{placement:{sectionId:selected.sectionId,subId:selected.subId}}:{})})))setEditor(null);
      }}>
        <fieldset className="sl-stack" disabled={submission.busy}>
          <p>Paste tab-separated pairs, for example from Quizlet or a spreadsheet. Exact duplicate pairs are skipped; existing cards stay unchanged.</p>
          <label>Text pairs<NativeTextArea rows={8} maxLength={1000000} value={importText} onChange={event=>{setImportText(event.currentTarget.value);guard?.markEdited();}} required/></label>
          {choices.length>1&&<label>Import into section<NativeSelect name="section">{choices.map((option,i)=><option key={i} value={i}>{option.label}</option>)}</NativeSelect></label>}
          <p>{importText.split(/\r?\n/).filter(line=>line.trim()).length} rows</p>
          {importError&&<p role="status">{importError}</p>}{submission.failure&&<p role="status">{submission.failure}</p>}
          <div className="study-actions"><NativeButton type="submit">Import cards</NativeButton><NativeButton type="button" onClick={cancelEditor}>Cancel</NativeButton></div>
        </fieldset>
      </form>}
      {editor && editor.kind !== 'section' && editor.kind!=='import' && (
        <CardForm editor={editor} initial={card?.fields ?? readCardFields()!} board={isRecord(card?.raw.data) ? card.raw.data.board : null}
          topic={editor.kind === 'rename' ? String(deck?.raw.topic ?? '') : ''} subjects={subjects} sections={editor.kind === 'card' ? choices : []}
          placement={placement} uploadRecording={uploadRecording} guard={guard} close={() => setEditor(null)} cancel={cancelEditor} save={(form, fields) => {
            const topic = field(form, 'topic');
            const selected = choices[Number(field(form, 'section'))];
            const chosen = (selected && Number(field(form, 'section')) !== placement) ? selected : undefined;
            const command: FlashcardCommand = editor.kind === 'new'
              ? { kind: 'create-deck', topic, subjectId: field(form, 'subject'), front: fields.front, back: fields.back, fields }
              : editor.kind === 'rename' ? { kind: 'rename-deck', deckId, topic }
                : { kind: 'save-card', deckId, front: fields.front, back: fields.back, fields,
                  ...(editor.cardId ? { cardId: editor.cardId } : {}),
                  ...(chosen ? { placement: { sectionId: chosen.sectionId, subId: chosen.subId } } : {}) };
            return submit(editor.revision, command);
          }} />
      )}
    </details>
  );
}
