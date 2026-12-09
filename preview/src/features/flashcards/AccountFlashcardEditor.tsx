import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { applyFlashcardCommand, editableFlashcardDecks, readFlashcardFolders, type FlashcardCommand } from './flashcard-commands.ts';
import { buildStructuredCard, cardFormats, readCardFields, type CardFields, type CardFormat } from './structured-card-editor.ts';
import { CardBoardEditor } from './CardBoardEditor.tsx';
import { readDeckSections } from './backup-decks.ts';
import { type BoardAddition } from './legacy-board.ts';
import {AiCardImport} from './AiCardImport';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {createEditorDraftStore,type EditorDraft,type DraftEditor} from './editor-drafts';
import { parsePastedCards } from './paste-cards';
import { inspectMp3, type Recording, type UploadRecording } from './music-file.ts';

export type SaveAccountChange = (revision: string, change: StudyMutation) => Promise<boolean>;
type Editor = DraftEditor;
type SectionOption = { label: string; sectionId: string; subId: string };
const field = (form: FormData, name: string) => String(form.get(name) ?? '');

function CardForm({ editor, initial, board, topic, subjects, sections, placement, save, close, uploadRecording, restored, onDraft }: {
  editor: Editor; initial: CardFields; board: unknown; topic: string; subjects: unknown[];
  sections: SectionOption[]; placement: number; save: (form: FormData, values: CardFields) => Promise<boolean>; close: () => void;
  uploadRecording?: UploadRecording | undefined;
  restored?:EditorDraft|undefined;onDraft:(fields:Record<string,string>,format:CardFormat,additions:BoardAddition[],recordingPending:boolean)=>void;
}) {
  const [format, setFormat] = useState(initial.format);
  const [additions, setAdditions] = useState<BoardAddition[]>(restored?.additions??[]);
  const formRef=useRef<HTMLFormElement>(null);
  const [needsRecording,setNeedsRecording]=useState(restored?.recordingPending??false);
  const [picked, setPicked] = useState<{ file: File; duration: number; uploaded?: Recording } | null>(null);
  const [trimStart, setTrimStart] = useState(initial.start || '0');
  const [trimEnd, setTrimEnd] = useState(initial.end);
  const [audioBusy, setAudioBusy] = useState(false);
  const [saving,setSaving]=useState(false),submitting=useRef(false);
  const [audioMessage, setAudioMessage] = useState('');
  const request = useRef(0);
  const music = format === 'music-extract' || format === 'music-set-work';
  const instructions = format === 'timeline' ? 'One event per line. Put a date before a dash.'
    : format === 'info' || music ? 'Start headings with # and points with -. Indent sub-points two spaces.'
      : format === 'list' ? 'Enter one item per line.' : '';
  const label = format === 'graph' ? 'Drawing notes' : format === 'list' ? 'List items' : format === 'timeline' ? 'Timeline events'
    : format === 'info' || music ? 'Notes and headings' : 'Card answer';

  function capture(){
    if(!formRef.current||submitting.current)return;
    const values:Record<string,string>={};
    for(const [key,value] of new FormData(formRef.current))if(typeof value==='string')values[key]=value;
    onDraft(values,format,additions,needsRecording||!!picked);
  }
  useEffect(()=>{capture();},[format,additions,trimStart,trimEnd,needsRecording,picked]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(submitting.current)return;
    if(needsRecording&&!picked){setAudioMessage('Select the MP3 again before saving this restored draft.');return;}
    const form = new FormData(event.currentTarget);
    let values: CardFields = {
      format, front: field(form, 'front'), back: field(form, 'back'), additions, ordered: form.has('ordered'),
      piece: field(form, 'piece'), composer: field(form, 'composer'), accepted: field(form, 'accepted'),
      marking: field(form, 'marking'), start: field(form, 'start'), end: field(form, 'end')
    };
    capture();submitting.current=true;setSaving(true);
    try{
    if (music && picked && uploadRecording) {
      const sample = buildStructuredCard({ ...values, recording: {
        audioPath: '00000000-0000-0000-0000-000000000000/preview.mp3', audioName: picked.file.name.slice(0, 200),
        durationSeconds: picked.duration
      } });
      if ('error' in sample) { setAudioMessage(sample.error); return; }
      let recording = picked.uploaded;
      if (!recording) {
        setAudioBusy(true);
        setAudioMessage('');
        try {
          recording = await uploadRecording(picked.file, picked.duration) ?? undefined;
        } catch { recording = undefined; }
        finally { setAudioBusy(false); }
        if (!recording) { setAudioMessage('The recording could not be uploaded.'); return; }
        setPicked({ ...picked, uploaded: recording });
      }
      values = { ...values, recording };
    }
    await save(form, values);
    }finally{submitting.current=false;setSaving(false);}
  }

  return (
    <form ref={formRef} className="planner-form" onChange={capture} onSubmit={submit}><fieldset disabled={saving} className="planner-form" style={{border:0,padding:0,margin:0,minWidth:0}}>
      {editor.kind !== 'card' && <label>Deck name<NativeInput name="topic" required maxLength={120} defaultValue={topic} /></label>}
      {editor.kind === 'new' && <label>Deck subject<NativeSelect name="subject" defaultValue={restored?.fields.subject??''}>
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
        {sections.length > 1 && <label>Card section<NativeSelect name="section" defaultValue={restored?.fields.section??placement}>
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
                  setNeedsRecording(false);
                  setTrimStart('0');
                  setTrimEnd(String(Math.floor(duration * 1000) / 1000));
                }
              } catch { setAudioMessage('The recording could not be read.'); }
              finally { if (version === request.current) setAudioBusy(false); }
            }} /></label>}
          {needsRecording&&!picked&&<p role="status">The draft retained your text and trim settings, but not the MP3 file. Select the recording again.</p>}{picked && <p>{picked.file.name}</p>}
        </>}
        {format === 'list' && <label className="planner-check"><NativeInput name="ordered" type="checkbox" defaultChecked={initial.ordered} /> Keep answer order</label>}
        {format === 'graph' && <CardBoardEditor board={board} additions={additions} change={setAdditions} />}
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
      <div className="study-actions">
        <NativeButton type="submit" disabled={audioBusy||needsRecording&&!picked}>{editor.kind === 'new' ? 'Save private deck' : editor.kind === 'rename' ? 'Save deck name' : 'Save card'}</NativeButton>
        <NativeButton type="button" onClick={()=>close()} disabled={audioBusy}>Close editor</NativeButton>
      </div>
    </fieldset></form>
  );
}

export function AccountFlashcardEditor({ snapshot, revision, save, offline = false, uploadRecording, owner, aiRequest }: {
  snapshot: LegacyStudySnapshot; revision: string; save: SaveAccountChange; offline?: boolean;
  uploadRecording?: UploadRecording | undefined; owner?:string;aiRequest?:ReturnType<typeof createStudyAiJson>;
}) {
  const decks = editableFlashcardDecks(snapshot);
  const folders=readFlashcardFolders(snapshot);
  const [folderName,setFolderName]=useState(''),[folderSubject,setFolderSubject]=useState('');
  const [paste,setPaste]=useState(''),[pasting,setPasting]=useState(false);
  const parsedPaste=parsePastedCards(paste);
  const [deckId, setDeckId] = useState('');
  const [aiEditor,setAiEditor]=useState<{deckId:string;revision:string}|null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const store=useMemo(()=>{try{return owner?createEditorDraftStore(window.localStorage,owner):null;}catch{return null;}},[owner]);
  const [drafts,setDrafts]=useState(()=>store?.list().drafts??[]);
  const [draftMessage,setDraftMessage]=useState('');
  const [restored,setRestored]=useState<EditorDraft|undefined>(undefined);
  const activeDraft=useRef<{id:string;raw:string|null;editor:Editor;deckId:string}|null>(null);
  function refreshDrafts(){setDrafts(store?.list().drafts??[]);}
  function openEditor(next:Editor){
    setRestored(undefined);activeDraft.current={id:crypto.randomUUID(),raw:null,editor:next,deckId:next.kind==='new'?'':deckId};
    setDraftMessage('');setEditor(next);
  }
  function capture(fields:Record<string,string>,format:CardFormat='term',additions:BoardAddition[]=[],recordingPending=false){
    const active=activeDraft.current;if(!active||!store||!owner)return;
    const draft:EditorDraft={id:active.id,owner,deckId:active.deckId,editor:active.editor,savedAt:Date.now(),fields,format,additions,recordingPending};
    const raw=store.put(draft,active.raw);
    if(raw===null){setDraftMessage('Draft autosave could not be confirmed. Keep the editor open or copy your text.');return;}
    active.raw=raw;setDraftMessage('Draft saved on this browser.');
  }
  function closeEditor(saved=false){
    const active=activeDraft.current;
    if(saved&&active?.raw&&store&&!store.remove(active.id,active.raw))setDraftMessage('The saved card is confirmed; a browser draft remains for review.');
    activeDraft.current=null;setEditor(null);setRestored(undefined);refreshDrafts();
  }
  function resume(entry:{draft:EditorDraft;raw:string}){
    const draft=entry.draft;
    if(draft.editor.revision!==revision){setDraftMessage('The account revision changed. Download this draft and review its contents before editing the latest deck.');return;}
    if(draft.editor.kind!=='new'&&!decks.some(d=>d.raw.id===draft.deckId)){setDraftMessage('The original deck is no longer available. Download the draft.');return;}
    activeDraft.current={id:draft.id,raw:entry.raw,editor:draft.editor,deckId:draft.deckId};
    setDeckId(draft.deckId);setRestored(draft);setPaste(draft.fields.paste??'');setEditor(draft.editor);setDraftMessage('');
  }
  function downloadDraft(raw:string){
    const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='study-flashcard-draft.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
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

  return (
    <details className="planner-form" open={offline || undefined}>
      <summary>{offline ? 'Edit flashcards offline' : 'Edit private flashcards'}</summary>
      {draftMessage&&<p role="status">{draftMessage}</p>}
      {aiEditor&&aiRequest&&<AiCardImport request={aiRequest} close={()=>setAiEditor(null)} save={cards=>submit(aiEditor.revision,{kind:'import-reviewed',deckId:aiEditor.deckId,cards})}/>}
      {!editor&&!aiEditor && <>
        {store&&<details><summary>Saved editor drafts ({drafts.length})</summary><NativeButton type="button" onClick={refreshDrafts}>Refresh saved drafts</NativeButton>{drafts.map(entry=><div key={entry.draft.id} className="planner-form"><strong>{entry.draft.fields.topic||entry.draft.fields.front||entry.draft.fields.name||'Unfinished '+entry.draft.editor.kind}</strong><span>{new Date(entry.draft.savedAt).toLocaleString()}</span><div className="study-actions"><NativeButton type="button" disabled={entry.draft.editor.revision!==revision} onClick={()=>resume(entry)}>Resume saved draft</NativeButton><NativeButton type="button" onClick={()=>downloadDraft(entry.raw)}>Download draft</NativeButton><NativeButton type="button" onClick={()=>{if(window.confirm('Discard this browser draft?')){if(!store.remove(entry.draft.id,entry.raw))setDraftMessage('The draft changed. Refresh and review it again.');refreshDrafts();}}}>Discard draft</NativeButton></div>{entry.draft.editor.revision!==revision&&<p>Account revision changed; download to review.</p>}</div>)}</details>}
        {!offline&&folders&&<details><summary>Manage flashcard folders</summary>
          <form className="planner-form" onSubmit={async event=>{event.preventDefault();if(await submit(revision,{kind:'create-folder',subjectId:folderSubject,name:folderName}))setFolderName('');}}>
            <label>Folder subject<NativeSelect value={folderSubject} onChange={event=>setFolderSubject(event.currentTarget.value)}><option value="">General</option>{subjects.map(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'?<option key={s.id} value={s.id}>{s.name}</option>:null)}</NativeSelect></label>
            <label>Folder name<NativeInput value={folderName} maxLength={120} required onChange={event=>setFolderName(event.currentTarget.value)}/></label>
            <NativeButton type="submit">Create folder</NativeButton>
          </form>
          {folders.map(folder=><div key={folder.id} className="study-actions"><strong>{folder.name} · {folder.deckIds.length} decks</strong>
            <NativeButton type="button" onClick={()=>{const name=window.prompt('Rename folder',folder.name);if(name?.trim())void submit(revision,{kind:'rename-folder',folderId:folder.id,name});}}>Rename folder {folder.name}</NativeButton>
            <NativeButton type="button" onClick={()=>{if(window.confirm('Delete this folder? Its decks will not be deleted.'))void submit(revision,{kind:'delete-folder',folderId:folder.id});}}>Delete folder {folder.name}</NativeButton>
          </div>)}
        </details>}
        <NativeButton type="button" onClick={() => openEditor({ kind: 'new', revision })}>Create private deck</NativeButton>
        {decks.length > 0 && <label>Private deck<NativeSelect value={deckId} onChange={event => setDeckId(event.currentTarget.value)}>
          <option value="">Choose a deck</option>
          {decks.map(item => <option key={item.raw.id} value={item.raw.id}>{String(item.raw.topic ?? 'Untitled deck')}</option>)}
        </NativeSelect></label>}
        {deck && <>
          {!offline&&folders&&<label>Deck folder<NativeSelect value={folders.find(f=>f.deckIds.includes(deckId))?.id??''} onChange={event=>void submit(revision,{kind:'assign-folder',deckId,folderId:event.currentTarget.value})}><option value="">No folder</option>{folders.filter(f=>f.subjectId===deck.raw.subjectId).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect></label>}
          <div className="study-actions">
            <NativeButton type="button" onClick={() => openEditor({ kind: 'rename', revision })}>Rename deck</NativeButton>
            <NativeButton type="button" onClick={() => openEditor({ kind: 'card', revision })}>Add card</NativeButton>
            <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision })}>Add section</NativeButton>
            {!offline&&<><NativeButton type="button" onClick={()=>{setPaste('');openEditor({kind:'paste',revision});}}>Paste multiple cards</NativeButton>{aiRequest&&<NativeButton type="button" onClick={()=>setAiEditor({deckId,revision})}>Generate from notes or photo</NativeButton>}
            <NativeButton type="button" onClick={async()=>{if(window.confirm('Delete this private deck and its cards? Export a backup first if you need it.')){if(await submit(revision,{kind:'delete-deck',deckId}))setDeckId('');}}}>Delete private deck</NativeButton></>}
          </div>
          {sections.length > 0 && <ul className="planner-list">{sections.map(section => <li key={section.id}>
            <strong>{section.name}</strong>
            <div className="study-actions">
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, sectionId: section.id })}>Rename {section.name}</NativeButton>
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, parentId: section.id })}>Add subsection to {section.name}</NativeButton>
              {!offline&&<NativeButton type="button" onClick={()=>{if(window.confirm('Remove this section? Its cards will become unsorted, not deleted.'))void submit(revision,{kind:'delete-section',deckId,sectionId:section.id});}}>Remove section {section.name}</NativeButton>}
            </div>
            {section.subs.length > 0 && <ul>{section.subs.map(sub => <li key={sub.id}>
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, parentId: section.id, sectionId: sub.id })}>Rename {sub.name}</NativeButton>
              {!offline&&<NativeButton type="button" onClick={()=>{if(window.confirm('Remove this subsection? Its cards will stay in the parent section.'))void submit(revision,{kind:'delete-section',deckId,sectionId:section.id,subId:sub.id});}}>Remove subsection {sub.name}</NativeButton>}
            </li>)}</ul>}
          </li>)}</ul>}
          <ul className="planner-list">{cards.map(item => <li key={item.raw.id}>
            <div className="study-actions">
              {item.fields ? <NativeButton type="button" onClick={() => openEditor({ kind: 'card', revision, cardId: item.raw.id })}>Edit {item.fields.front}</NativeButton>
                : <span>{String(item.raw.front ?? 'Unreadable card')} · Original editor</span>}
              {!offline&&<NativeButton type="button" aria-label={'Delete '+String(item.raw.front??'card')} onClick={()=>{if(window.confirm('Delete this card from the private deck?'))void submit(revision,{kind:'delete-card',deckId,cardId:item.raw.id});}}>Delete</NativeButton>}
              {([-1, 1] as const).map(step => (
                <NativeButton key={step} type="button" disabled={deck.cards[item.index + step]?.status !== 'identified'}
                  aria-label={`Move ${String(item.raw.front ?? 'card')} ${step === -1 ? 'up' : 'down'}`}
                  onClick={() => void submit(revision, { kind: 'move-card', deckId, cardId: item.raw.id, step })}>{step === -1 ? '↑' : '↓'}</NativeButton>
              ))}
            </div>
          </li>)}</ul>
        </>}
      </>}
      {editor?.kind === 'section' && (
        <form className="planner-form" onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          if (await submit(editor.revision, { kind: 'save-section', deckId, name: field(fields, 'name'),
            ...(editor.sectionId ? { id: editor.sectionId } : {}), ...(editor.parentId ? { parentId: editor.parentId } : {})
          })) closeEditor(true);
        }}>
          <label>Section name<NativeInput name="name" required maxLength={100} defaultValue={restored?.fields.name??currentSection?.name??''} onChange={event=>capture({name:event.currentTarget.value})} /></label>
          <div className="study-actions"><NativeButton type="submit">Save section</NativeButton><NativeButton type="button" onClick={() => closeEditor()}>Close editor</NativeButton></div>
        </form>
      )}
      {editor?.kind==='paste'&&<form className="planner-form" onSubmit={async event=>{event.preventDefault();if(pasting||parsedPaste.invalid.length||parsedPaste.tooLarge||!parsedPaste.cards.length)return;setPasting(true);try{if(await submit(editor.revision,{kind:'paste-cards',deckId,input:paste})){setPaste('');closeEditor(true);}}finally{setPasting(false);}}}>
       <p>Paste one question and answer per line, separated by a tab, spaced dash, comma or colon. Review the parsed cards before saving.</p>
       <label>Paste flashcards<NativeTextArea rows={8} value={paste} maxLength={200000} disabled={pasting} onChange={event=>{setPaste(event.currentTarget.value);capture({paste:event.currentTarget.value});}}/></label>
       {parsedPaste.tooLarge?<p role="status">Use at most 200 cards per import.</p>:<p role="status">{parsedPaste.cards.length} complete cards{parsedPaste.invalid.length?' · Review line(s): '+parsedPaste.invalid.join(', '):''}</p>}
       <ol>{parsedPaste.cards.map((card,index)=><li key={index}><strong>{card.front}</strong> — {card.back}</li>)}</ol>
       <div className="study-actions"><NativeButton type="submit" disabled={pasting||parsedPaste.tooLarge||!!parsedPaste.invalid.length||!parsedPaste.cards.length}>Import reviewed cards</NativeButton><NativeButton type="button" disabled={pasting} onClick={()=>{setPaste('');closeEditor();}}>Close editor</NativeButton></div>
      </form>}
      {editor && editor.kind !== 'section' && editor.kind!=='paste' && (
        <CardForm key={activeDraft.current?.id} editor={editor} initial={restored?{...(card?.fields??readCardFields()!),...restored.fields,format:restored.format,ordered:restored.fields.ordered!==undefined,additions:restored.additions}:card?.fields??readCardFields()!} board={isRecord(card?.raw.data) ? card.raw.data.board : null}
          topic={restored?.fields.topic??(editor.kind === 'rename' ? String(deck?.raw.topic ?? '') : '')} subjects={subjects} sections={editor.kind === 'card' ? choices : []}
          placement={placement} uploadRecording={uploadRecording} restored={restored} onDraft={capture} close={()=>closeEditor()} save={async(form, fields) => {
            const topic = field(form, 'topic');
            const selected = choices[Number(field(form, 'section'))];
            const chosen = (selected && Number(field(form, 'section')) !== placement) ? selected : undefined;
            const command: FlashcardCommand = editor.kind === 'new'
              ? { kind: 'create-deck', topic, subjectId: field(form, 'subject'), front: fields.front, back: fields.back, fields }
              : editor.kind === 'rename' ? { kind: 'rename-deck', deckId, topic }
                : { kind: 'save-card', deckId, front: fields.front, back: fields.back, fields,
                  ...(editor.cardId ? { cardId: editor.cardId } : {}),
                  ...(chosen ? { placement: { sectionId: chosen.sectionId, subId: chosen.subId } } : {}) };
            const ok=await submit(editor.revision,command);if(ok)closeEditor(true);return ok;
          }} />
      )}
    </details>
  );
}
