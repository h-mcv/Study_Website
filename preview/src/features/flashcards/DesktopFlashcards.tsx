import {createContext, useCallback, useRef, useState, type ReactNode} from 'react';
import {LegacyDialog} from '../../parity/LegacyDialog';
import type {CourseSpecReader} from '../classes/course-spec-reader';
import {CreationDestination} from './creation-destination';
import {NativeButton} from '../../ui/native-controls';
import type {StudyMutation} from '../../data/account-study-writer';
import type {EditorIdentity} from './editor-draft-store';

export type DeckEditorRequest = Omit<EditorIdentity, 'revision'> & {
  deckId?: string;
  subjectId?: string;
};
type DesktopActions = {
  openEditor: (request: DeckEditorRequest) => void;
  openCreation: (subjectId: string, deckId?: string, quizlet?: boolean) => void;
  recover: () => void;
  share?: (deckId: string) => void;
  importShared?: (subjectId: string) => void;
  openVisibility?: (deckId: string) => void;
  save: (revision: string, change: StudyMutation) => Promise<boolean>;
  revision: string;
  offline: boolean;
  reportUnbackedForm: (id: string, value: boolean) => void;
  courseSpecReader?:CourseSpecReader|undefined;
  community?: ReactNode;
  utility?: ReactNode;
};
export const DesktopFlashcardContext = createContext<DesktopActions | null>(null);

type Modal =
  | { kind: 'editor'; request: DeckEditorRequest }
  | { kind: 'create'; deckId?: string; subjectId: string; initial: CreationMode }
  | { kind: 'recover' }
  | { kind: 'share'; deckId: string }
  | { kind: 'shared'; subjectId: string }
  | { kind: 'visibility'; deckId: string };
type CreationMode = 'manual' | 'photo' | 'paste' | 'notes' | 'info-photo' | 'quizlet';
const creationModes = [
  ['manual', '✍️ Manually'], ['photo', '📷 From Photos'], ['paste', '📋 Paste / Import'],
  ['notes', '🪄 Magic Notes (AI)'], ['info-photo', '📄 Info cards from photo'], ['quizlet', '🟣 Import from Quizlet'],
] as const;
type Props = {
  children: ReactNode;
  mobile?: boolean;
  defaultSubject?:string|undefined;
  recovery?: ReactNode;
  courseSpecReader?:CourseSpecReader|undefined;
  community?: ReactNode;
  utility?: ReactNode;
  renderShared?: (subjectId: string) => ReactNode;
  renderVisibility?: (deckId: string) => ReactNode;
  renderShare?: (deckId: string) => ReactNode;
  renderEditor: (request: DeckEditorRequest | null, close: () => void) => ReactNode;
  renderGeneration?: (mode: 'photo' | 'notes' | 'info-photo', subjectId: string, deckId: string, close: () => void) => ReactNode;
  offline: boolean;
  locked?: boolean;
  onUnbackedFormChange?: (value:boolean) => void;
  revision: string;
  save: DesktopActions['save'];
};
const titles: Record<EditorIdentity['kind'], string> = {
  new: 'Create Flashcards', rename: 'Rename deck', card: 'Edit card', section: 'Section',
  import: 'Paste / Import Flashcards', 'import-new': 'Paste / Import Flashcards', diagram: 'Deck diagram', quizlet: 'Import from Quizlet',
  'quizlet-new': 'Import from Quizlet', 'move-deck': 'Move deck', manual: 'Edit deck', 'manual-new': 'Create Flashcards',
};
export function FlashcardDialog({title, close, children, wide = false}: {
  title: string; close: () => void; children: ReactNode; wide?: boolean;
}) {
  return <LegacyDialog label={title} close={close} wide={wide}>
    <div className="fc-modal-head"><h2>{title}</h2><NativeButton type="button" className="button icon" aria-label="Close" onClick={close}>×</NativeButton></div>
    <div className="fc-modal-body">{children}</div>
  </LegacyDialog>;
}
function CreateFlashcards({modal, renderEditor, renderGeneration, close, offline}: {
  modal: Extract<Modal, {kind: 'create'}>;
  renderEditor: Props['renderEditor'];
  renderGeneration: Props['renderGeneration'];
  close: () => void;
  offline: boolean;
}) {
  const [subjectId,setSubject]=useState(modal.subjectId),[topic,setTopic]=useState('');
  const [mode, setMode] = useState(modal.initial);
  const [generationMode, setGenerationMode] = useState<'photo'|'notes'|'info-photo'>('photo');
  const [visited, setVisited] = useState<CreationMode[]>([modal.initial]);
  function select(next: CreationMode) {
    setMode(next);
    if(next==='photo'||next==='notes'||next==='info-photo')setGenerationMode(next);
    setVisited(previous => previous.includes(next) ? previous : [...previous, next]);
  }
  return <CreationDestination.Provider value={modal.deckId?null:{subjectId,topic,setSubject,setTopic}}><FlashcardDialog title="Create Flashcards" close={close} wide>
    <div className="row fc-create-modes" role="group" aria-label="Flashcard creation mode">
      {creationModes.map(([id, label]) => <NativeButton key={id} type="button" className={'button '+(mode === id ? 'primary' : 'ghost')}
        aria-pressed={mode === id} onClick={() => select(id)}>{label}</NativeButton>)}
    </div>
    {visited.filter(id => id === 'manual' || id === 'paste' || id === 'quizlet').map(id => {
      const kind = id === 'manual' ? modal.deckId ? 'manual' : 'manual-new'
        : id === 'paste' ? modal.deckId ? 'import' : 'import-new'
        : modal.deckId ? 'quizlet' : 'quizlet-new';
      return <div key={id} hidden={id !== mode}>
        {offline && id !== 'manual' ? <p>Reconnect to import flashcards.</p> : renderEditor({
          kind, subjectId: modal.subjectId, ...(id==='manual'?{manualMode:'create'}:{}), ...(modal.deckId ? {deckId: modal.deckId} : {})
        }, close)}
      </div>;
    })}
    {visited.some(id => id === 'photo' || id === 'notes' || id === 'info-photo') && <div hidden={mode !== 'photo' && mode !== 'notes' && mode !== 'info-photo'}>
      {renderGeneration?.(generationMode, modal.subjectId, modal.deckId ?? '', close) ?? <p>Reconnect to generate flashcards.</p>}
    </div>}
  </FlashcardDialog></CreationDestination.Provider>;
}
export function DesktopFlashcards({children, mobile=false, defaultSubject, recovery, community, courseSpecReader, utility, renderShared, renderShare, renderVisibility, renderEditor, renderGeneration, offline, locked, onUnbackedFormChange, revision, save}: Props) {
  const [modal, setModal] = useState<Modal | null>(null);
  const unbackedForms=useRef(new Set<string>());
  const reportUnbackedForm=useCallback((id:string,value:boolean)=>{
    if(value)unbackedForms.current.add(id);
    else unbackedForms.current.delete(id);
    onUnbackedFormChange?.(unbackedForms.current.size>0);
  },[onUnbackedFormChange]);
  const close=()=>{
    if(locked)return;
    if(unbackedForms.current.size&&!window.confirm('The device could not save this unfinished form. Close anyway?'))return;
    setModal(null);
  };
  const actions: DesktopActions = {
    openEditor: request => {if(!mobile)setModal({kind: 'editor', request});},
    openCreation: (subjectId, deckId, quizlet) => {if(!mobile)setModal({kind: 'create', subjectId:subjectId||defaultSubject||'', ...(deckId ? {deckId} : {}), initial: quizlet ? 'quizlet' : 'manual'});},
    recover: () => {if(!mobile)setModal({kind: 'recover'});},
    ...(!mobile&&renderShare ? {share: (deckId: string) => setModal({kind: 'share', deckId})} : {}),
    ...(!mobile&&renderShared ? {importShared: (subjectId: string) => setModal({kind: 'shared', subjectId})} : {}),
    ...(!mobile&&renderVisibility ? {openVisibility: (deckId: string) => setModal({kind:'visibility', deckId})} : {}),
    offline, revision, save, community, courseSpecReader, utility, reportUnbackedForm
  };
  return <DesktopFlashcardContext.Provider value={actions}>
    <div className={mobile?"desktop-flashcards mobile-parity-flashcards":"desktop-flashcards"}>{children}</div>
    {!mobile&&modal?.kind === 'create' && <CreateFlashcards modal={modal} renderEditor={renderEditor} renderGeneration={renderGeneration} close={close} offline={offline}/>}
    {!mobile&&modal?.kind === 'editor' && <FlashcardDialog title={modal.request.kind === 'card' && !modal.request.cardId ? 'Add card' : titles[modal.request.kind]} close={close} wide={['card','manual','diagram'].includes(modal.request.kind)}>{renderEditor(modal.request, close)}</FlashcardDialog>}
    {!mobile&&modal?.kind === 'recover' && <FlashcardDialog title="Recover flashcard drafts" close={close} wide>{recovery}{renderEditor(null, close)}</FlashcardDialog>}
    {!mobile&&modal?.kind === 'share' && <FlashcardDialog title="Share flashcard deck" close={close} wide>{renderShare?.(modal.deckId)}</FlashcardDialog>}
    {!mobile&&modal?.kind === 'visibility' && <FlashcardDialog title="Deck privacy" close={close} wide>{renderVisibility?.(modal.deckId)}</FlashcardDialog>}
    {!mobile&&modal?.kind === 'shared' && <FlashcardDialog title="Import shared set" close={close}>{renderShared?.(modal.subjectId)}</FlashcardDialog>}
  </DesktopFlashcardContext.Provider>;
}
