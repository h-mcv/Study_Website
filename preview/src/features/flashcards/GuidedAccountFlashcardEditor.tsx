import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { applyFlashcardCommand, editableFlashcardDecks, type FlashcardCommand } from './flashcard-commands.ts';
import { buildStructuredCard, cardFormats, readCardFields, type CardFields, type CardFormat } from './structured-card-editor.ts';
import { CardBoardEditor } from './CardBoardEditor.tsx';
import { readDeckSections } from './backup-decks.ts';
import { type BoardAddition } from './legacy-board.ts';
import { inspectMp3, type Recording, type UploadRecording } from './music-file.ts';

import type { createMobileDraftGuard } from '../mobile/draft-leave-guard';
import { captureEditorForm, createEditorDraftStore, listPriorEditorDrafts, copyPriorEditorDraft, editorDeckStamp, emptyEditorValues, type EditorIdentity, type EditorFormValues, type SavedEditorDraft } from './editor-draft-store.ts';
import {parsePastedCards} from './paste-cards.ts';
import { downloadStudyBackup } from '../account/download-study-backup';
import {folderSubjects} from './folder-commands.ts';
import {FolderManager} from './FolderManager';
import {QuizletImport} from './QuizletImport';
import {DeckDiagramEditor} from './DeckDiagramEditor';
import {readDeckDiagram} from './deck-diagram.ts';
import {GeneratedCards} from './GeneratedCards';
import {guidedEditorDecks,applyGuidedFlashcardCommand,type GuidedEditorScope} from '../learning/guided-editor-scope.ts';
import type {createStudyAiJson} from '../../data/study-ai-json';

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
type Editor = EditorIdentity;
type SectionOption = { label: string; sectionId: string; subId: string };
const field = (form: FormData, name: string) => String(form.get(name) ?? '');

function CardForm({ editor, initial, board, topic, subjects, sections, placement, save, close, cancel, uploadRecording, guard, restored, persist, defaultSubject }: {
  editor: Editor; initial: CardFields; board: unknown; topic: string; subjects: unknown[];
  sections: SectionOption[]; placement: number; save: (form: FormData, values: CardFields) => Promise<boolean>; close: () => void; cancel: () => void;
  uploadRecording?: UploadRecording | undefined; guard?:DraftGuard|undefined; restored?:EditorFormValues|undefined; persist:(values:EditorFormValues)=>void;defaultSubject?:string|undefined;
}) {
  const [format, setFormat] = useState(restored?.format??initial.format);
  const [additions, setAdditions] = useState<BoardAddition[]>(restored?.additions??[]);
  const [requiresAudio,setRequiresAudio]=useState(restored?.requiresAudio??false);
  const formRef=useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState<{ file: File; duration: number; uploaded?: Recording } | null>(null);
  const [trimStart, setTrimStart] = useState(restored?.fields.start??(initial.start || '0'));
  const [trimEnd, setTrimEnd] = useState(restored?.fields.end??initial.end);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMessage, setAudioMessage] = useState('');
  const request = useRef(0);
  const submission=useConfirmedEditorSave(guard);
  const music = format === 'music-extract' || format === 'music-set-work';
  const capture=useCallback(()=>{if(formRef.current&&!submission.busy&&!formRef.current.closest('fieldset:disabled')&&!formRef.current.querySelector(':scope > fieldset:disabled'))persist(captureEditorForm(formRef.current,format,additions,music&&requiresAudio));},[persist,format,additions,music,requiresAudio,submission.busy]);
  useEffect(()=>{capture();},[capture,trimStart,trimEnd]);
  const instructions = format === 'timeline' ? 'One event per line. Put a date before a dash.'
    : format === 'info' || music ? 'Start headings with # and points with -. Indent sub-points two spaces.'
      : format === 'list' ? 'Enter one item per line.' : '';
  const label = format === 'graph' ? 'Drawing notes' : format === 'list' ? 'List items' : format === 'timeline' ? 'Timeline events'
    : format === 'info' || music ? 'Notes and headings' : 'Card answer';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(audioBusy||submission.busy)return;
    if(music&&requiresAudio&&!picked){setAudioMessage('Choose the MP3 again before saving this recovered draft.');return;}
    const form = new FormData(event.currentTarget);
    const confirmed=await submission.run(async()=>{
    let values: CardFields = {
      format, front: field(form, 'front'), back: field(form, 'back'), additions, ordered: form.has('ordered'),
      piece: field(form, 'piece'), composer: field(form, 'composer'), accepted: field(form, 'accepted'),
      marking: field(form, 'marking'), start: field(form, 'start'), end: field(form, 'end'),
      numericValue:field(form,'numericValue'),numericTolerance:field(form,'numericTolerance'),numericUnits:field(form,'numericUnits'),algebraVariable:field(form,'algebraVariable'),algebraExpression:field(form,'algebraExpression'),algebraMode:field(form,'algebraMode'),workingRows:field(form,'workingRows'),mathTemplate:field(form,'mathTemplate')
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
    <form ref={formRef} className="planner-form" onSubmit={submit} onChangeCapture={()=>{guard?.markEdited();capture();}}>
      <fieldset className="sl-stack" disabled={submission.busy}>
      {editor.kind !== 'card' && <label>Deck name<NativeInput name="topic" required maxLength={120} defaultValue={restored?.fields.topic??topic} /></label>}
      {editor.kind === 'new' && <label>Deck subject<NativeSelect name="subject" defaultValue={defaultSubject??restored?.fields.subject??''}>
        {!defaultSubject&&<option value="">General</option>}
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
        {format !== 'music-set-work' && <label>Card prompt<NativeTextArea name="front" rows={2} defaultValue={restored?.fields.front??initial.front} required maxLength={2000} /></label>}
        {music && <>
          <label>Set work or piece<NativeInput name="piece" defaultValue={restored?.fields.piece??initial.piece} maxLength={200} required={format === 'music-set-work'} /></label>
          <label>Composer<NativeInput name="composer" defaultValue={restored?.fields.composer??initial.composer} maxLength={200} /></label>
          {uploadRecording && <label>MP3 recording<NativeInput type="file" accept=".mp3,audio/mpeg" disabled={audioBusy}
            onChange={async event => {
              const file = event.currentTarget.files?.[0];
              if (!file) return;
              setRequiresAudio(true);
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
                  const start=Number(trimStart),end=Number(trimEnd);
                  if(!(restored?.requiresAudio&&Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end>start&&end<=duration)){
                    setTrimStart('0');setTrimEnd(String(Math.floor(duration * 1000) / 1000));
                  }
                }
              } catch { setAudioMessage('The recording could not be read.'); }
              finally { if (version === request.current) setAudioBusy(false); }
            }} /></label>}
          {picked && <p>{picked.file.name}</p>}
          {requiresAudio&&!picked&&<p role="status">The draft fields are retained, but select the MP3 again before saving.</p>}
        </>}
        {format === 'list' && <label className="planner-check"><NativeInput name="ordered" type="checkbox" defaultChecked={restored?.ordered??initial.ordered} /> Keep answer order</label>}
        {format === 'graph' && <CardBoardEditor board={board} additions={additions} change={change=>{guard?.markEdited();setAdditions(change);}} />}
        {instructions && <p>{instructions}</p>}
        <label>{label}<NativeTextArea name="back" rows={4} defaultValue={restored?.fields.back??initial.back} required={format !== 'graph'} maxLength={20000} /></label>
        {format==='term'&&<><label>Exact accepted answers (optional), one per line<NativeTextArea name="accepted" key="exact-accepted" rows={3} defaultValue={restored?.fields.accepted??initial.accepted} maxLength={3000}/></label><p className="sl-help">Only use for short factual answers with a finite set of correct forms. Enter every acceptable response including the primary answer. Case, signs and accents matter. Leave blank for normal AI or self-marking.</p><details className="sl-disclosure" open={!!(restored?.fields.numericValue||initial.numericValue)||undefined}><summary>Reviewed numerical final answer (optional)</summary><div className="sl-stack"><p>Use only when the prompt has a single numerical result. Enter the reviewed value, absolute tolerance (0 for exact), and equivalent spellings of the same unit at the same scale. The ordinary answer above should explain the method. Leave the exact text answers blank.</p><label>Expected numerical value<NativeInput name="numericValue" maxLength={160} defaultValue={restored?.fields.numericValue??initial.numericValue??''} placeholder="9.81"/></label><label>Absolute tolerance<NativeInput name="numericTolerance" maxLength={160} defaultValue={restored?.fields.numericTolerance??initial.numericTolerance??''} placeholder="0.01"/></label><label>Required units, one same-scale alias per line<NativeTextArea name="numericUnits" maxLength={500} rows={3} defaultValue={restored?.fields.numericUnits??initial.numericUnits??''} placeholder="m/s²"/></label><p className="sl-help">Leave units blank only for a unitless response. Decimal, scientific E notation and simple fractions are supported. This does not mark working, significant figures, algebraic expressions or convert units.</p></div></details><details className="sl-disclosure" open={!!(restored?.fields.algebraExpression||initial.algebraExpression)||undefined}><summary>Reviewed algebraic expression (optional)</summary><div className="sl-stack"><p>Choose equivalent-expression practice, a required expanded or fully linear-factorised form, or a complete real solution set for a linear or quadratic equation. Choose rational roots only or exact real roots (including surds and no real roots). For solutions, enter the polynomial on the left of an equation equal to zero, not the roots. For equation equivalence, enter both sides with one equals sign. Leave the other checking criteria blank.</p><label>Algebra checking mode<NativeSelect aria-label="Algebra checking mode" name="algebraMode" defaultValue={restored?.fields.algebraMode??initial.algebraMode??'expression'}><option value="expression">Equivalent expression</option><option value="expanded">Expanded and collected polynomial</option><option value="factorised">Fully factorised into linear factors</option><option value="solutions">Complete solution set (polynomial = 0)</option><option value="real-solutions">All real roots (including surds or no real roots)</option><option value="equation">Equivalent polynomial equation</option></NativeSelect></label><label>Algebra variable<NativeInput name="algebraVariable" maxLength={1} defaultValue={restored?.fields.algebraVariable??initial.algebraVariable??''} placeholder="x"/></label><label>Expected polynomial expression<NativeInput name="algebraExpression" maxLength={300} defaultValue={restored?.fields.algebraExpression??initial.algebraExpression??''} placeholder="2x^2+5x+3"/></label><p className="sl-help">Supports a single variable, degree up to 12, rational constants, parentheses, addition, multiplication and division by nonzero constants. Solution-set modes support linear and quadratic equations. Exact real-root mode also accepts reviewed surds and the empty real solution set. The complete set is derived exactly, including repeated roots. Required-form mode checks collected monomials or a product of linear factors; enter a model in the required form. Other conventions, variable denominators, complex roots, arbitrary radical expressions, trigonometry and method marks are not assessed.</p></div></details><details className="sl-disclosure" open={!!(restored?.fields.workingRows||initial.workingRows)||undefined}><summary>Reviewed mathematical checkpoints (optional)</summary><div className="sl-stack"><p>For a multi-step exercise, review two to six intermediate or final results. Each has 1–5 practice points. Use labels that tell the student what to find without giving away the result. Enter one row per checkpoint, separating fields with a vertical bar. Leave all other answer criteria blank.</p><p className="sl-help">Numerical row: Label | points | number | value | absolute tolerance | units (separate aliases with semicolons; leave the last field empty for unitless). Algebra row: Label | points | expression, expanded, factorised, solutions, real-solutions or equation | variable | expression. For solutions, polynomial = 0; for equation, enter both sides including =.</p><label>Reviewed checkpoint rows<NativeTextArea name="workingRows" rows={6} maxLength={3000} defaultValue={restored?.fields.workingRows??initial.workingRows??''} placeholder={'Acceleration | 2 | number | 3 | 0 | m/s²\nFinal speed | 3 | number | 12 | 0 | m/s'}/></label><p className="sl-help">These checkpoints score explicit results independently, not the reasoning between them or official SEC method marks. Alternative solution methods may require self-check.</p></div></details><details className="sl-disclosure" open={!!(restored?.fields.mathTemplate||initial.mathTemplate)||undefined}><summary>Reviewed generated exercise family (optional)</summary><div className="sl-stack"><p>Choose only if this card explains the selected method and the deck covers the topic. The engine can introduce up to four independently checked exercises, one at a time after spaced successful reviews. No AI-generated answer key is used. Leave all other answer criteria blank.</p><label>Reviewed exercise family<NativeSelect aria-label="Reviewed exercise family" name="mathTemplate" defaultValue={restored?.fields.mathTemplate??initial.mathTemplate??''}><option value="">None</option><option value="linear-equation">Linear equations with rational solutions</option><option value="expand-binomial">Expand two linear brackets</option><option value="constant-acceleration">Constant acceleration from rest (velocity and displacement)</option></NativeSelect></label><p className="sl-help">Choosing a family confirms it is appropriate for this card. The normal prompt and answer remain available for revision.</p></div></details></>}
        {format === 'music-extract' && <>
          <div className="planner-fields">
            <label>Start (seconds)<NativeInput name="start" type="number" step="any" min={0} required value={trimStart}
              onChange={event => setTrimStart(event.currentTarget.value)} /></label>
            <label>End (seconds)<NativeInput name="end" type="number" step="any" min={0} required value={trimEnd}
              onChange={event => setTrimEnd(event.currentTarget.value)} /></label>
          </div>
          <label>Accepted answers, one per line<NativeTextArea name="accepted" rows={3} defaultValue={restored?.fields.accepted??initial.accepted} maxLength={3000} /></label>
          <label>Marking notes<NativeTextArea name="marking" rows={3} defaultValue={restored?.fields.marking??initial.marking} maxLength={3000} /></label>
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

export function GuidedAccountFlashcardEditor({ snapshot, revision, save, offline = false, uploadRecording, guard, draftOwner, draftBrand, aiRequest,onGeneratedPendingChange,guidedScope,guidedTopic }: {
  snapshot: LegacyStudySnapshot; revision: string; save: SaveAccountChange; offline?: boolean;
  uploadRecording?: UploadRecording | undefined;guard?:DraftGuard|undefined;draftOwner?:string;draftBrand?:'lc'|'jc';aiRequest?:ReturnType<typeof createStudyAiJson>;onGeneratedPendingChange?:((pending:boolean)=>void)|undefined;guidedScope?:GuidedEditorScope|undefined;guidedTopic?:string|undefined;
}) {
  const decks = guidedScope?guidedEditorDecks(snapshot,guidedScope):editableFlashcardDecks(snapshot);
  const [deckId, setDeckId] = useState(guidedScope?.deckId??'');
  const dragging=useRef<{deckId:string;cardId:string;revision:string}|null>(null);
  const [dragOver,setDragOver]=useState<string|null>(null);
  const [generatedPending,setGeneratedPending]=useState(false);
  const reportGenerated=useCallback((pending:boolean)=>{setGeneratedPending(pending);onGeneratedPendingChange?.(pending);},[onGeneratedPendingChange]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const submission=useConfirmedEditorSave(guard);
  const [importText,setImportText]=useState('');
  const [importError,setImportError]=useState('');
  const store=useMemo(()=>{try{return draftOwner&&draftBrand?createEditorDraftStore(window.localStorage,draftOwner,draftBrand):null;}catch{return null;}},[draftOwner,draftBrand]);
  const [savedForms,setSavedForms]=useState<ReturnType<NonNullable<typeof store>['list']>['records']>([]);
  const [draftNotice,setDraftNotice]=useState('');
  const [olderReview,setOlderReview]=useState<{owner:string;brand:'lc'|'jc';records:ReturnType<typeof listPriorEditorDrafts>['records']}|null>(null);
  const olderReviewed=!!olderReview&&olderReview.owner===draftOwner&&olderReview.brand===draftBrand;
  const olderForms=olderReviewed?olderReview.records:[];
  const [restored,setRestored]=useState<EditorFormValues|undefined>(undefined);
  const activeForm=useRef<{draft:SavedEditorDraft;raw:string|null}|null>(null);
  const refreshForms=useCallback(()=>{if(!store)return;const result=store.list();setSavedForms(result.records);if(!result.available)setDraftNotice('Device draft storage is unavailable. Keep this form open.');},[store]);
  useEffect(()=>{if(!editor)refreshForms();},[editor,refreshForms]);
  const persist=useCallback((values:EditorFormValues)=>{
    const active=activeForm.current;if(!active)return;
    const next={...active.draft,values,savedAt:Date.now()};
    const raw=store?.put(next,active.raw)??null;
    activeForm.current={draft:next,raw:raw??active.raw};
    if(raw)setDraftNotice('Unfinished form saved on this device.');
    else setDraftNotice('Device draft could not be updated (storage full or another tab changed it). Keep the form open or export it.');
  },[store]);
  function reviewOlderForms(){
    if(!draftOwner||!draftBrand||offline||!store)return;
    try{const result=listPriorEditorDrafts(window.localStorage,draftOwner);setOlderReview({owner:draftOwner,brand:draftBrand,records:result.records});
    if(!result.available)setDraftNotice('Earlier editor form storage is unavailable.');}catch{setDraftNotice('Earlier editor form storage is unavailable.');}
  }
  function copyOlder(item:ReturnType<typeof listPriorEditorDrafts>['records'][number]){
    if(!draftOwner||!draftBrand||!store||offline||generatedPending||submission.busy)return;
    let latest:ReturnType<typeof listPriorEditorDrafts>['records'][number]|undefined;
    try{latest=listPriorEditorDrafts(window.localStorage,draftOwner).records.find(row=>row.draft.id===item.draft.id);}catch{setDraftNotice('Earlier editor form storage is unavailable.');return;}
    if(!latest||latest.raw!==item.raw){reviewOlderForms();setDraftNotice('The earlier draft changed. Review it again.');return;}
    const target=decks.find(row=>row.raw.id===item.draft.deckId);
    const draft=copyPriorEditorDraft(item.raw,draftOwner,draftBrand,revision,editorDeckStamp(target?.raw),crypto.randomUUID());
    if(!draft||!resumable(draft)){setDraftNotice('The earlier form is stale or incompatible. Export the original without overwriting newer records.');return;}
    if(!window.confirm('Copy this earlier form into the current '+draftBrand.toUpperCase()+' editor? The original device record will be retained.'))return;
    const raw=store.put(draft,null);if(!raw){setDraftNotice('The recovery copy could not be verified. The original form is unchanged.');return;}
    resume({draft,raw});setDraftNotice('Earlier form copied into the current editor. The original remains on this device.');
  }
  function closeEditor(){
    const active=activeForm.current;activeForm.current=null;
    if(active?.raw&&store&&!store.remove(active.draft,active.raw))setDraftNotice('A device draft could not be cleared. Review it before restoring.');
    else setDraftNotice('');
    refreshForms();setEditor(null);setRestored(undefined);
  }
  function openEditor(next:Editor){
    if(generatedPending||submission.busy||guard?.getSnapshot().saving)return;
    guard?.markEdited();setImportText('');setImportError('');setRestored(undefined);setDraftNotice('');
    activeForm.current=draftOwner&&draftBrand?{draft:{version:1,id:crypto.randomUUID(),owner:draftOwner,brand:draftBrand,deckId:next.kind==='new'||next.kind==='quizlet-new'?'':deckId,deckStamp:next.kind==='new'||next.kind==='quizlet-new'?null:editorDeckStamp(deck?.raw),editor:next,values:emptyEditorValues(),savedAt:Date.now()},raw:null}:null;
    setEditor(next);
  }
  function cancelEditor(){
    if(guard&&!guard.canLeave(()=>window.confirm('Discard this unsaved flashcard form?')))return;
    if(guard&&!guard.discard())return;
    closeEditor();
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
  const subjects: unknown[] = Array.isArray(snapshot.subjects) ? snapshot.subjects.filter(s=>!guidedScope||isRecord(s)&&s.id===guidedScope.subjectId) : [];
  const currentSection = (editor?.parentId ? sections.find(item => item.id === editor.parentId)?.subs : sections)
    ?.find(item => item.id === editor?.sectionId);
  const placement = Math.max(0, choices.findIndex(entry =>
    entry.sectionId === card?.raw.secId && entry.subId === (card.raw.subId ?? '')));
  const submit = (baseline: string, command: FlashcardCommand) => save(baseline, current => guidedScope?applyGuidedFlashcardCommand(current,guidedScope,command):applyFlashcardCommand(current, command));
  function matchesGuidedDraft(draft:SavedEditorDraft){
    if(!guidedScope)return true;
    if(draft.editor.kind==='new')return guidedScope.kind==='flashcard-create'&&draft.values.fields.subject===guidedScope.subjectId;
    return (draft.editor.kind==='card'||draft.editor.kind==='import')&&decks.some(d=>d.raw.id===draft.deckId);
  }
  const visibleForms=savedForms.filter(item=>matchesGuidedDraft(item.draft));
  function resumable(draft:SavedEditorDraft){
    if(draft.editor.revision!==revision||!matchesGuidedDraft(draft))return false;
    if(draft.editor.kind==='new')return true;
    if(draft.editor.kind==='quizlet-new')return !offline&&!guard;
    const target=decks.find(item=>item.raw.id===draft.deckId);
    if(!target||editorDeckStamp(target.raw)!==draft.deckStamp)return false;
    if((draft.editor.kind==='quizlet'||draft.editor.kind==='move-deck')&&(offline||guard||target.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id)))return false;
    if(draft.editor.kind==='diagram'&&(guard||offline||!readDeckDiagram(target.raw.diagram)))return false;
    if(draft.editor.beforeCardId&&!target.cards.some(card=>card.status==='identified'&&card.raw.id===draft.editor.beforeCardId))return false;
    if(draft.editor.cardId&&!target.cards.some(card=>card.status==='identified'&&card.raw.id===draft.editor.cardId&&!!readCardFields(card.raw)))return false;
    return true;
  }
  function resume(item:{draft:SavedEditorDraft;raw:string}){
    if(!resumable(item.draft)||submission.busy||guard?.getSnapshot().saving)return;
    const latest=store?.list().records.find(record=>record.draft.id===item.draft.id);
    if(!latest||latest.raw!==item.raw){refreshForms();setDraftNotice('This device draft changed. Review it again.');return;}
    activeForm.current=item;setDeckId(item.draft.deckId);setRestored(item.draft.values);setImportText(item.draft.values.fields.pairs??'');setImportError('');guard?.markEdited();setEditor(item.draft.editor);
  }
  const unpublished=!guidedScope&&!!deck&&!deck.raw.communitySig&&!(Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deckId));
  async function removeDeck(){
    if(!deck||offline||!unpublished||!window.confirm('Delete this private deck and all its cards? Its existing study history will be retained.'))return;
    if(await submission.run(()=>submit(revision,{kind:'delete-deck',deckId})))setDeckId('');
  }
  async function removeSection(sectionId:string,subId?:string){
    if(!unpublished||offline||!window.confirm(subId?'Remove this subsection? Its cards will remain in the parent section.':'Remove this section? Its cards will remain in the deck, without a section.'))return;
    await submission.run(()=>submit(revision,{kind:'delete-section',deckId,sectionId,...(subId?{subId}:{})}));
  }
  function dropBefore(beforeCardId:string|null){
    const source=dragging.current;dragging.current=null;setDragOver(null);
    if(!source||source.deckId!==deckId||source.revision!==revision||source.cardId===beforeCardId||!unpublished||offline||submission.busy)return;
    void submission.run(()=>submit(revision,{kind:'reorder-card',deckId,cardId:source.cardId,beforeCardId}));
  }
  async function removeCard(cardId:string){
    if(!unpublished||offline||!window.confirm('Delete this card? Its previous study history will be retained.'))return;
    await submission.run(()=>submit(revision,{kind:'delete-card',deckId,cardId}));
  }

  return (
    <details className="planner-form" open={!!guidedScope || offline || !!guard || undefined}>
      <summary>{offline ? 'Edit flashcards offline' : 'Edit private flashcards'}</summary>
      {draftNotice&&<p role="status">{draftNotice}</p>}
      {editor&&activeForm.current&&<NativeButton type="button" disabled={submission.busy||!!guard?.getSnapshot().saving} onClick={()=>{const form=activeForm.current;if(form)downloadStudyBackup(JSON.stringify(form.draft,null,2),'flashcard-form.json');}}>Export current unfinished form</NativeButton>}
      {!editor && <>
        {visibleForms.length>0&&<section className="sl-card sl-stack" aria-label="Saved unfinished flashcard forms"><h3>Unfinished forms on this device</h3><p>Only forms for this verified account and site are shown. A changed account revision requires manual review, not automatic replay.</p>{visibleForms.map(item=><div className="sl-card sl-stack" key={item.draft.id}><p>{item.draft.values.fields.front||item.draft.values.fields.topic||item.draft.values.fields.name||'Unfinished '+item.draft.editor.kind+' form'}</p><small>{new Date(item.draft.savedAt).toLocaleString()}</small><div className="study-actions"><NativeButton type="button" disabled={!resumable(item.draft)} onClick={()=>resume(item)}>Resume saved form</NativeButton><NativeButton type="button" onClick={()=>downloadStudyBackup(JSON.stringify(item.draft,null,2),'flashcard-form.json')}>Export form</NativeButton><NativeButton type="button" onClick={()=>{if(window.confirm('Discard this unfinished device form?')){store?.remove(item.draft,item.raw);refreshForms();}}}>Discard saved form</NativeButton></div>{!resumable(item.draft)&&<p>Account or deck revision changed. Export the form to review its content; it will not overwrite newer records.</p>}</div>)}</section>}
        {!guidedScope&&!offline&&draftOwner&&draftBrand&&store&&<details className="sl-card"><summary>Earlier React editor forms</summary><p>Older forms may not identify a site brand. Review only your own device drafts; copying never removes the original.</p><NativeButton type="button" disabled={generatedPending} onClick={reviewOlderForms}>{olderReviewed?'Refresh earlier forms':'Find earlier editor forms'}</NativeButton>{olderReviewed&&!olderForms.length&&<p>No recognised earlier editor forms for this account.</p>}{olderForms.map(item=><div className="sl-card sl-stack" key={item.draft.id}><p>{item.draft.fields.front||item.draft.fields.topic||item.draft.fields.name||'Unfinished '+item.draft.editor.kind+' form'}</p><small>{new Date(item.draft.savedAt).toLocaleString()}</small><div className="study-actions"><NativeButton type="button" disabled={generatedPending||item.draft.editor.revision!==revision} onClick={()=>copyOlder(item)}>Copy into current editor</NativeButton><NativeButton type="button" onClick={()=>downloadStudyBackup(item.raw,'earlier-flashcard-form.json')}>Export original form</NativeButton></div>{item.draft.editor.revision!==revision&&<p>Account revision changed; export for manual review rather than overwriting newer records.</p>}</div>)}</details>}
        {!guidedScope&&!offline&&aiRequest&&<GeneratedCards snapshot={snapshot} revision={revision} save={save} request={aiRequest} onPendingChange={reportGenerated}/>}
        <fieldset className="sl-stack" disabled={generatedPending}>
        {!guidedScope&&!offline&&<FolderManager snapshot={snapshot} revision={revision} save={save}/>}
        {(!guidedScope||guidedScope.kind==='flashcard-create')&&<NativeButton type="button" onClick={() => openEditor({ kind: 'new', revision })}>Create private deck</NativeButton>}
        {!guidedScope&&!offline&&!guard&&<NativeButton type="button" onClick={()=>openEditor({kind:'quizlet-new',revision})}>Import Quizlet as new deck</NativeButton>}
        {decks.length > 0 && <label>Private deck<NativeSelect value={deckId} onChange={event => setDeckId(event.currentTarget.value)}>
          <option value="">Choose a deck</option>
          {decks.map(item => <option key={item.raw.id} value={item.raw.id}>{String(item.raw.topic ?? 'Untitled deck')}</option>)}
        </NativeSelect></label>}
        {deck && <>
          <div className="study-actions">
            {!guidedScope&&<NativeButton type="button" onClick={() => openEditor({ kind: 'rename', revision })}>Rename deck</NativeButton>}
            {unpublished&&!offline&&!guard&&<NativeButton type="button" onClick={()=>openEditor({kind:'move-deck',revision})}>Change deck subject</NativeButton>}
            <NativeButton type="button" onClick={() => openEditor({ kind: 'card', revision })}>Add card</NativeButton>
            {!guidedScope&&<NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision })}>Add section</NativeButton>}
            <NativeButton type="button" onClick={() => openEditor({kind:'import',revision})}>Import text pairs</NativeButton>
            {unpublished&&!offline&&!guard&&<NativeButton type="button" onClick={()=>openEditor({kind:'quizlet',revision})}>Import from Quizlet</NativeButton>}
            {unpublished&&!offline&&!guard&&<NativeButton type="button" disabled={!readDeckDiagram(deck.raw.diagram)} onClick={()=>openEditor({kind:'diagram',revision})}>{readDeckDiagram(deck.raw.diagram)?.imageDataUrl?'Edit deck diagram':'Add deck diagram'}</NativeButton>}
            {unpublished&&!offline&&<><label>Keep card order<NativeInput type="checkbox" checked={deck.raw.keepOrder===true} disabled={submission.busy} onChange={event=>void submission.run(()=>submit(revision,{kind:'set-deck-order',deckId,keepOrder:event.target.checked}))}/></label><NativeButton type="button" disabled={submission.busy} onClick={()=>void removeDeck()}>Delete private deck</NativeButton></>}
          </div>
          {deck.raw.diagram!==undefined&&!readDeckDiagram(deck.raw.diagram)&&<p role="status">The saved deck diagram is unreadable. It is retained for recovery.</p>}
          {!guidedScope&&sections.length > 0 && <ul className="planner-list">{sections.map(section => <li key={section.id}>
            <strong>{section.name}</strong>
            <div className="study-actions">
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, sectionId: section.id })}>Rename {section.name}</NativeButton>
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, parentId: section.id })}>Add subsection to {section.name}</NativeButton>
              {unpublished&&!offline&&<NativeButton type="button" disabled={submission.busy} onClick={()=>void removeSection(section.id)}>Remove section {section.name}</NativeButton>}
            </div>
            {section.subs.length > 0 && <ul>{section.subs.map(sub => <li key={sub.id}>
              <NativeButton type="button" onClick={() => openEditor({ kind: 'section', revision, parentId: section.id, sectionId: sub.id })}>Rename {sub.name}</NativeButton>
              {unpublished&&!offline&&<NativeButton type="button" disabled={submission.busy} onClick={()=>void removeSection(section.id,sub.id)}>Remove subsection {sub.name}</NativeButton>}
            </li>)}</ul>}
          </li>)}</ul>}
          {unpublished&&!offline&&<p className="sl-help">Drag a card by its reorder handle, or use the arrow controls. Insert a new card before any existing card.</p>}
          <ul className="planner-list">{cards.map(item => <li key={item.raw.id} className={dragOver===item.raw.id?'sl-active-row':undefined} onDragOver={event=>{if(dragging.current){event.preventDefault();setDragOver(item.raw.id);}}} onDrop={event=>{if(dragging.current){event.preventDefault();dropBefore(item.raw.id);}}}>
            <div className="study-actions">
              {unpublished&&!offline&&<><span draggable={!submission.busy} role="img" aria-label={'Drag to reorder '+String(item.raw.front??'card')} title="Drag to reorder" style={{cursor:'grab',padding:8}} onDragStart={event=>{dragging.current={deckId,cardId:item.raw.id,revision};event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain','flashcard');}} onDragEnd={()=>{dragging.current=null;setDragOver(null);}}>⠿</span><NativeButton type="button" disabled={submission.busy} onClick={()=>openEditor({kind:'card',revision,beforeCardId:item.raw.id})} aria-label={'Insert card before '+String(item.raw.front??'card')}>Insert before</NativeButton></>}
              {item.fields ? <NativeButton type="button" onClick={() => openEditor({ kind: 'card', revision, cardId: item.raw.id })}>Edit {item.fields.front}</NativeButton>
                : <span>{String(item.raw.front ?? 'Unreadable card')} · Original editor</span>}
              {unpublished&&!offline&&<NativeButton type="button" disabled={submission.busy} onClick={()=>void removeCard(item.raw.id)} aria-label={'Delete '+String(item.raw.front??'card')}>Delete card</NativeButton>}
              {!guidedScope&&([-1, 1] as const).map(step => (
                <NativeButton key={step} type="button" disabled={deck.cards[item.index + step]?.status !== 'identified'}
                  aria-label={`Move ${String(item.raw.front ?? 'card')} ${step === -1 ? 'up' : 'down'}`}
                  onClick={() => void submission.run(()=>submit(revision, { kind: 'move-card', deckId, cardId: item.raw.id, step }))}>{step === -1 ? '↑' : '↓'}</NativeButton>
              ))}
            </div>
          </li>)}</ul>
          {unpublished&&!offline&&cards.length>0&&<div className={dragOver==='end'?'sl-active-row sl-card':'sl-card'} onDragOver={event=>{if(dragging.current){event.preventDefault();setDragOver('end');}}} onDrop={event=>{if(dragging.current){event.preventDefault();dropBefore(null);}}}>Drop here to move to end</div>}
        </>}
        </fieldset>
      </>}
      {editor?.kind === 'section' && (
        <form className="planner-form" onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          if (await submission.run(()=>submit(editor.revision, { kind: 'save-section', deckId, name: field(fields, 'name'),
            ...(editor.sectionId ? { id: editor.sectionId } : {}), ...(editor.parentId ? { parentId: editor.parentId } : {})
          }))) closeEditor();
        }} onChangeCapture={event=>{guard?.markEdited();persist(captureEditorForm(event.currentTarget));}}>
          <fieldset className="sl-stack" disabled={submission.busy}>
          <label>Section name<NativeInput name="name" required maxLength={100} defaultValue={restored?.fields.name??currentSection?.name??''} /></label>
          <div className="study-actions"><NativeButton type="submit">Save section</NativeButton><NativeButton type="button" onClick={cancelEditor}>Cancel</NativeButton></div>
          {submission.failure&&<p role="status">{submission.failure}</p>}
          </fieldset>
        </form>
      )}
      {editor?.kind==='import'&&<form className="planner-form" onSubmit={async event=>{
        event.preventDefault();setImportError('');
        const parsed=parsePastedCards(importText);
        if(parsed.tooLarge||!parsed.cards.length||parsed.invalid.length){setImportError(parsed.invalid.length?'Check malformed rows: '+parsed.invalid.slice(0,20).join(', ')+'. No cards saved.':'Enter up to 200 complete prompt/answer pairs.');return;}
        const form=new FormData(event.currentTarget),selected=choices[Number(field(form,'section'))];
        if(await submission.run(()=>submit(editor.revision,{kind:'import-terms',deckId,cards:parsed.cards,...(selected?{placement:{sectionId:selected.sectionId,subId:selected.subId}}:{})})))closeEditor();
      }} onChangeCapture={event=>{guard?.markEdited();persist(captureEditorForm(event.currentTarget));}}>
        <fieldset className="sl-stack" disabled={submission.busy}>
          <p>Paste one prompt and answer per line, separated by a tab, spaced dash, comma or colon. Tabs are recommended for notes with punctuation. Exact duplicate pairs are skipped; existing cards stay unchanged.</p>
          <label>Text pairs<NativeTextArea name="pairs" rows={8} maxLength={1000000} value={importText} onChange={event=>{setImportText(event.currentTarget.value);guard?.markEdited();}} required/></label>
          {choices.length>1&&<label>Import into section<NativeSelect name="section" defaultValue={restored?.fields.section??'0'}>{choices.map((option,i)=><option key={i} value={i}>{option.label}</option>)}</NativeSelect></label>}
          <p>{importText.split(/\r?\n/).filter(line=>line.trim()).length} rows</p>
          {importError&&<p role="status">{importError}</p>}{submission.failure&&<p role="status">{submission.failure}</p>}
          <div className="study-actions"><NativeButton type="submit">Import cards</NativeButton><NativeButton type="button" onClick={cancelEditor}>Cancel</NativeButton></div>
        </fieldset>
      </form>}
      {editor?.kind==='move-deck'&&deck&&<form className="planner-form" onChangeCapture={event=>persist(captureEditorForm(event.currentTarget))} onSubmit={async event=>{
        event.preventDefault();const subjectId=field(new FormData(event.currentTarget),'subject');
        if(!window.confirm('Move this deck to the selected subject? Its cards and history stay unchanged; old folder memberships are removed.'))return;
        if(await submission.run(()=>submit(editor.revision,{kind:'move-deck-subject',deckId,subjectId})))closeEditor();
      }}><fieldset className="sl-stack" disabled={submission.busy}><label>New deck subject<NativeSelect name="subject" required defaultValue={restored?.fields.subject??''}><option value="">Choose a different subject</option>{folderSubjects(snapshot).filter(s=>s.id!==deck.raw.subjectId).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><NativeButton type="submit">Move deck</NativeButton><NativeButton type="button" onClick={cancelEditor}>Cancel</NativeButton>{submission.failure&&<p role="status">{submission.failure}</p>}</fieldset></form>}
      {editor?.kind==='quizlet-new'&&<QuizletImport restored={restored?.fields} persist={fields=>persist({...emptyEditorValues(),fields})} sections={choices.slice(0,1)} newDeck={{subjects:folderSubjects(snapshot)}} busy={submission.busy} save={async(cards,_index,destination)=>{if(!destination)return false;if(await submission.run(()=>submit(editor.revision,{kind:'create-deck-terms',...destination,cards}))){closeEditor();return true;}return false;}} cancel={cancelEditor}/>}
      {editor?.kind==='quizlet'&&deck&&<QuizletImport key={deckId} restored={restored?.fields} persist={fields=>persist({...emptyEditorValues(),fields})} sections={choices} busy={submission.busy} save={async(cards,index)=>{const selected=choices[index];if(!selected)return false;if(await submission.run(()=>submit(editor.revision,{kind:'import-terms',deckId,cards,placement:{sectionId:selected.sectionId,subId:selected.subId}}))){closeEditor();return true;}return false;}} cancel={cancelEditor}/>}
      {editor?.kind==='diagram'&&deck&&<DeckDiagramEditor key={deckId} original={deck.raw.diagram} restored={restored?.fields} persist={(diagram,fields)=>persist({...emptyEditorValues(),fields:{...fields,diagram:JSON.stringify(diagram)}})} busy={submission.busy} save={async diagram=>{if(await submission.run(()=>submit(editor.revision,{kind:'save-diagram',deckId,diagram})))closeEditor();else return false;return true;}} cancel={cancelEditor}/>}
      {editor && editor.kind !== 'section' && editor.kind!=='import' && editor.kind!=='diagram' && editor.kind!=='quizlet' && editor.kind!=='quizlet-new' && editor.kind!=='move-deck' && (
        <CardForm editor={editor} initial={card?.fields ?? readCardFields()!} board={isRecord(card?.raw.data) ? card.raw.data.board : null}
          topic={editor.kind === 'rename' ? String(deck?.raw.topic ?? '') : guidedTopic??''} subjects={subjects} defaultSubject={guidedScope?.subjectId} sections={editor.kind === 'card' ? choices : []}
          placement={placement} uploadRecording={uploadRecording} guard={guard} restored={restored} persist={persist} close={closeEditor} cancel={cancelEditor} save={(form, fields) => {
            const topic = field(form, 'topic');
            const selected = choices[Number(field(form, 'section'))];
            const chosen = (selected && Number(field(form, 'section')) !== placement) ? selected : undefined;
            const command: FlashcardCommand = editor.kind === 'new'
              ? { kind: 'create-deck', topic, subjectId: guidedScope?.subjectId??field(form, 'subject'), front: fields.front, back: fields.back, fields }
              : editor.kind === 'rename' ? { kind: 'rename-deck', deckId, topic }
                : { kind: 'save-card', deckId, front: fields.front, back: fields.back, fields,
                  ...(editor.cardId ? { cardId: editor.cardId } : {}),
                  ...(editor.beforeCardId?{beforeCardId:editor.beforeCardId}:{}),
                  ...(chosen ? { placement: { sectionId: chosen.sectionId, subId: chosen.subId } } : {}) };
            return submit(editor.revision, command);
          }} />
      )}
    </details>
  );
}
