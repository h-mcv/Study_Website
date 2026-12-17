import {useContext, useState, type CSSProperties, type ReactNode} from 'react';
import {NativeButton, NativeInput} from '../../ui/native-controls';
import {isRecord, type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readClassRecords} from '../classes/class-records';
import {mobileDeckLibrary} from '../mobile/mobile-library-model';
import {FlashcardCourseInsights} from './FlashcardCourseInsights';
import {DesktopFlashcardContext,FlashcardDialog} from './DesktopFlashcards';
import {applyFolderCommand, folderSubjects} from './folder-commands';
import {desktopDeckStatistics, flashcardSubjectColor} from './DesktopDeckDetail';
import {shuffleStudyCards,type StudyCard,type StudyDeck} from './backup-decks';
import type {ClassRecord} from '../classes/class-records';

type Tab = 'mine' | 'insights' | 'community';
export function DesktopDeckLibrary({snapshot, decks, subjectId, onSubjectChange, search, onSearch, onOpen, onStudy, onWordBank, insightContent, continuation, mobile=false}: {
  snapshot: LegacyStudySnapshot; decks: StudyDeck[]; subjectId: string; onSubjectChange: (id: string) => void;
  search: string; onSearch: (query: string) => void; onOpen: (id: string) => void;
  onStudy: () => void; onWordBank: (title: string, cards: StudyCard[], test: boolean) => void; insightContent: ReactNode; continuation?:ReactNode; mobile?:boolean;
}) {
  const actions = useContext(DesktopFlashcardContext);
  const [tab, setTab] = useState<Tab>('mine');
  const [flipOptions,setFlipOptions]=useState<{subject:ClassRecord;kind:'vocab'|'verb'|'synonyms';label:string}|null>(null);
  const subjects = folderSubjects(snapshot);
  const selection = subjects.find(subject => subject.id === subjectId);
  const creationSubject = selection?.id ?? subjects[0]?.id ?? '';
  const library = mobileDeckLibrary(snapshot, decks, {subjectId: selection?.id ?? '', search});
  const folders = selection ? library.folders.filter(folder => folder.subjectId === selection.id) : library.folders;
  const ungrouped = selection ? library.ungrouped.filter(deck => deck.subjectId === selection.id) : library.ungrouped;
  const languages=readClassRecords(snapshot).filter(subject=>subject.language&&(!selection||selection.id===subject.id));
  const now = Date.now();
  const missing = (Array.isArray(snapshot.flashcardDecks) ? snapshot.flashcardDecks : []).filter(deck => isRecord(deck) && deck._flashcardCardsMissing).length;
  function create(quizlet = false) {
    if (!creationSubject) { window.alert('Choose a subject first.'); return; }
    actions?.openCreation(creationSubject, undefined, quizlet);
  }
  function saveFolder(command: Parameters<typeof applyFolderCommand>[1]) {
    if (actions && !actions.offline) void actions.save(actions.revision, current => applyFolderCommand(current, command));
  }
  const chips = <div className="fc-chips" role="group" aria-label="Filter decks by subject">
    <NativeButton type="button" className={'fc-chip'+(!selection ? ' active' : '')} aria-pressed={!selection} onClick={() => onSubjectChange('')}>All</NativeButton>
    {subjects.filter(subject => subject.id === selection?.id || decks.some(deck => deck.subjectId === subject.id)).map(subject =>
      <NativeButton type="button" key={subject.id} className={'fc-chip'+(subject.id === selection?.id ? ' active' : '')}
        aria-pressed={subject.id === selection?.id} onClick={() => onSubjectChange(subject.id)}>{subject.name}</NativeButton>)}
  </div>;
  const cards = (rows: StudyDeck[]) => <div className="fc-deck-grid">{rows.map(deck => {
    const {total, secure, due} = desktopDeckStatistics(snapshot, deck.id, now);
    const score = total ? Math.round(100 * secure / total) : 0;
    const count = deck.cards.length + deck.skipped;
    return <NativeButton unstyled type="button" className="fc-deck" key={deck.id} style={{'--subject':flashcardSubjectColor(snapshot,deck.subjectId)} as CSSProperties} onClick={() => onOpen(deck.id)}>
      <strong>{deck.topic}</strong><span className="meta">{deck.subject || 'No subject'} · {count} card{count === 1 ? '' : 's'}</span>
      <span className="fc-deck-foot"><span className="fc-mini" aria-hidden="true"><i style={{width:score+'%'}}/></span><span className="meta">{score}%{due && count ? ' · '+due+' to review' : ''}</span></span>
    </NativeButton>;
  })}</div>;
  return <div className="fc-wrap fc-library">
    <div className="page-header"><div><h1 onClick={event => {if (!mobile&&event.detail === 3) actions?.recover();}}>Flashcards</h1><p className="muted">{mobile?'Flip through and test decks for every subject.':'Create, flip through and test decks for every subject.'}</p></div>
      <div className="toolbar">
        {selection && !mobile && <NativeButton type="button" className="button ghost" disabled={actions?.offline} onClick={() => {
          const name = window.prompt('New folder name');
          if (name?.trim()) saveFolder({kind:'save-folder',subjectId:selection.id,name});
        }}>📁 New folder</NativeButton>}
        <NativeButton type="button" className="button primary" onClick={onStudy}>🧠 Study all {selection?.name ?? 'subjects'}</NativeButton>
        {!mobile&&<><NativeButton type="button" className="button ghost" disabled={actions?.offline} onClick={() => create(true)}>🟣 Import from Quizlet</NativeButton>
        <NativeButton type="button" className="button ghost" disabled={!actions?.importShared} onClick={()=>actions?.importShared?.(creationSubject)}>🔗 Import shared set</NativeButton></>}
        {!mobile&&<NativeButton type="button" className="button primary" onClick={() => create()}>+ Create deck</NativeButton>}
      </div>
    </div>
    {missing > 0 && <div className="card side-note fc-recovery-notice"><strong>Some flashcard data needs recovery.</strong>
      <p className="small">{missing} deck(s) have an incomplete saved card list.</p>{!mobile&&<NativeButton type="button" className="button ghost" onClick={actions?.recover}>Review flashcard recovery</NativeButton>}</div>}
    <div className="fc-chips fc-library-tabs" role="group" aria-label="Flashcard library tabs">
      {([['mine','My decks'], ['insights','📊 Insights'], ['community','🌐 Community']] as const).filter(([id])=>!mobile||id!=='community').map(([id,label]) => <NativeButton key={id} type="button"
        className={'fc-chip'+(tab === id ? ' active' : '')} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</NativeButton>)}
    </div>
    {!mobile&&tab === 'community' ? actions?.community ?? <p className="empty">Reconnect to view Community.</p> : tab === 'insights' ? <>{chips}<FlashcardCourseInsights snapshot={snapshot} decks={decks} subjectId={subjectId} mobile={mobile}>{insightContent}</FlashcardCourseInsights></>
      : !decks.length && !missing ? <div className="fc-empty"><div className="fc-empty-emoji">🗂️</div><h2>No flashcards yet</h2>
        <p className="muted">Make your first deck by hand, from a photo of your notes, by pasting from Quizlet, or let Sparky turn your class notes into cards.</p>
        {!mobile&&<NativeButton type="button" className="button primary" onClick={() => create()}>+ Create your first deck</NativeButton>}
      </div> : <>
        {continuation}
        <div className="field fc-search"><NativeInput type="search" autoComplete="off" placeholder="Search decks and cards…" aria-label="Search decks and cards" value={search} onChange={event => onSearch(event.currentTarget.value)}/></div>
        {chips}
        {folders.map(folder => <div className="card section fc-library-folder" key={folder.id}><div className="row fc-library-folder-head">
          <strong>📁 {folder.name}{!selection && <span className="small"> · {subjects.find(subject => subject.id === folder.subjectId)?.name}</span>}</strong>
          {!mobile&&<NativeButton type="button" className="button ghost danger" disabled={actions?.offline} onClick={() => {
            if (window.confirm('Delete this folder? Its decks will stay in your library.')) saveFolder({kind:'delete-folder',id:folder.id});
          }}>Delete folder</NativeButton>}</div>
          {folder.decks.length ? cards(folder.decks) : <p className="empty">No decks in this folder yet — assign one from its deck page.</p>}
        </div>)}
        {folders.length > 0 && ungrouped.length > 0 && <p className="small fc-ungrouped">Ungrouped</p>}
        {ungrouped.length ? cards(ungrouped) : !folders.some(folder => folder.decks.length) && <p className="empty">{search.trim() ? 'No decks or cards match that search.' : 'No decks for this subject yet — create one above.'}</p>}
      </>}
    {tab==='mine'&&languages.length>0&&<section className="wb-shelf"><h2>📚 Language word banks</h2><p className="muted">Flip through or be tested on the vocab, verbs and synonyms in your Word Bank.</p>
      {languages.map(subject=>{
        const color=flashcardSubjectColor(snapshot,subject.id);
        const vocab=subject.vocab.map(entry=>({id:entry.id,front:entry.phrase,back:entry.english,answer:{kind:'term' as const},sectionId:null,subId:null}));
        const verbs=subject.verbs.map(entry=>({id:entry.id,front:entry.infinitive,back:entry.english,answer:{kind:'term' as const},sectionId:null,subId:null}));
        const synonyms=subject.synonyms.map(entry=>({id:entry.id,front:entry.word,back:entry.synonyms.join(', '),answer:{kind:'list' as const,items:entry.synonyms,ordered:false},sectionId:null,subId:null}));
        const kinds=[['vocab','🗣️ Vocab & phrases',vocab],['verb','🔤 Verbs',verbs],['synonyms','🔁 Synonyms',synonyms]] as const;
        return <div className="wb-subject" key={subject.id}><div className="wb-subject-head"><i style={{background:color}}/><strong>{subject.name}</strong></div><div className="wb-tiles">
          {kinds.map(([kind,label,entries])=><div className="wb-tile" key={kind} style={{'--subject':color} as CSSProperties}>
            <strong>{label}</strong><span className="small">{entries.length} {entries.length===1?'entry':'entries'}</span>
            {!!entries.length&&<div className="row"><NativeButton type="button" className="button primary" onClick={()=>setFlipOptions({subject,kind,label})}>Flip through</NativeButton><NativeButton type="button" className="button" onClick={()=>onWordBank(subject.name+' · '+label,entries,true)}>Test me</NativeButton></div>}
            <a className="button ghost" href={'/classes?subject='+encodeURIComponent(subject.id)+'&section=wordbank&kind='+kind}>{entries.length?'Manage':'+ Add some in Word Bank'}</a>
          </div>)}
        </div></div>;
      })}
    </section>}
    {flipOptions&&<WordBankFlipOptions {...flipOptions} close={()=>setFlipOptions(null)} start={(title,cards)=>{setFlipOptions(null);onWordBank(title,cards,false);}}/>}
    {mobile&&actions?.utility}
  </div>;
}

function WordBankFlipOptions({subject,kind,label,close,start}:{subject:ClassRecord;kind:'vocab'|'verb'|'synonyms';label:string;close:()=>void;start:(title:string,cards:StudyCard[])=>void}){
 const [side,setSide]=useState<'english'|'target'>(kind==='verb'?'english':'target');
 const [keep,setKeep]=useState(false);
 const available=subject.tenseOptions.filter(t=>subject.learnedTenses?.includes(t.id));
 const [tenses,setTenses]=useState<string[]>(()=>available.map(t=>t.id));
 function go(){
  const cards:StudyCard[]=kind==='vocab'?subject.vocab.map(entry=>({id:entry.id,front:side==='english'?entry.english:entry.phrase,back:side==='english'?entry.phrase:entry.english,faceLabels:side==='english'?['English',subject.name]:[subject.name,'English'],answer:{kind:'term'},sectionId:null,subId:null})):
   kind==='verb'?subject.verbs.map(entry=>({id:entry.id,front:side==='english'?entry.english:entry.infinitive,back:side==='english'?entry.infinitive:entry.english,faceLabels:side==='english'?['English','Infinitive & conjugations']:[subject.name+' infinitive','English & conjugations'],answer:{kind:'term'},sectionId:null,subId:null,wordBankBack:{kind:'verb',infinitive:entry.infinitive,english:entry.english,tenses:available.filter(t=>tenses.includes(t.id)).map(t=>{const data=entry.tenses.find(d=>d.id===t.id);return {id:t.id,label:t.label,irregular:data?.irregular??false,forms:data?.forms??[]};})}})):
   subject.synonyms.filter(entry=>entry.synonyms.length).map(entry=>({id:entry.id,front:entry.word,back:entry.synonyms.join(', '),faceLabels:[subject.name+' word','Other ways of saying it'],answer:{kind:'list',items:entry.synonyms,ordered:false},sectionId:null,subId:null,wordBankBack:{kind:'synonyms',items:entry.synonyms}}));
  if(cards.length)start(subject.name+' · '+label,keep?cards:shuffleStudyCards(cards));
 }
 return <FlashcardDialog title={subject.name+' — '+label+': flip through'} close={close}>
  {kind!=='synonyms'?<div className="field fc-wb-options"><label>Show on the front</label><div className="row">
   <NativeButton type="button" className={'button '+(side==='target'?'primary':'ghost')} aria-pressed={side==='target'} onClick={()=>setSide('target')}>{subject.name}{kind==='verb'?' infinitive':''}</NativeButton>
   <NativeButton type="button" className={'button '+(side==='english'?'primary':'ghost')} aria-pressed={side==='english'} onClick={()=>setSide('english')}>English</NativeButton>
  </div></div>:<p className="small">The front shows the word and the back lists its synonyms.</p>}
  {kind==='verb'&&<><p className="small">The back shows a table of conjugations for the tenses you pick.</p>{available.length?<div className="field fc-wb-options"><label>Which tenses?</label>{available.map(t=><label key={t.id} className="fc-check"><NativeInput type="checkbox" checked={tenses.includes(t.id)} onChange={event=>{const checked=event.currentTarget.checked;setTenses(old=>checked?[...old,t.id]:old.filter(id=>id!==t.id));}}/>{t.label}</label>)}</div>:<p className="empty">You haven't ticked any tenses as learnt yet — do that on the Verbs page of this subject's Word Bank first.</p>}</>}
  <label className="fc-check"><NativeInput type="checkbox" checked={keep} onChange={event=>setKeep(event.currentTarget.checked)}/> Keep in order (don't shuffle)</label>
  <div className="fc-modal-foot"><NativeButton type="button" className="button ghost" onClick={close}>Cancel</NativeButton><NativeButton type="button" className="button primary" onClick={go}>Start flipping</NativeButton></div>
 </FlashcardDialog>;
}
