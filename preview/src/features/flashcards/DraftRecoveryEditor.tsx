import { NativeButton, NativeInput, NativeTextArea } from '../../ui/native-controls';
import { useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { type createDraftRecovery } from './draft-recovery.ts';
import { type DraftInspection } from './legacy-draft-inspection.ts';
import { LegacyBoardPreview } from './LegacyBoardPreview.tsx';

type Props = {
  recovery: ReturnType<typeof createDraftRecovery>;
  subjectId: string;
  accountReviewAvailable: boolean;
  allowCopy?: boolean;
};

function DraftInspectionView({ inspection, back, copy, unowned }: { inspection: DraftInspection; back: () => void; copy?: ((topic:string)=>Promise<{ok:boolean;message:string}>) | undefined; unowned?:boolean }) {
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<string | null>(null);
  const [topic,setTopic]=useState(inspection.topic),[copying,setCopying]=useState(false),[copied,setCopied]=useState(false),[message,setMessage]=useState('');
  const pending=useRef(false);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!copy||pending.current||copied)return;
    if(!window.confirm(unowned?'Only copy this untagged draft if it is your own work. Save the supported cards privately?':'Copy the saved cards privately? Notes, source photos and unconfirmed generated cards remain in the original backup.'))return;
    pending.current=true;setCopying(true);
    try{const result=await copy(topic);setCopied(result.ok);setMessage(result.message);}
    finally{pending.current=false;setCopying(false);}
  }
  const image = selectedImage === null ? null : inspection.images[selectedImage];
  const groups = [
    { label: 'Saved cards', cards: inspection.cards },
    { label: 'Cards prepared for review', cards: inspection.reviewedCards }
  ];
  return (
    <>
      <h3>{inspection.topic || 'Untitled draft'}</h3>
      <p>{copy?'Supported saved cards can be copied into a new private deck. Source photos, notes and unconfirmed generated cards stay in the original backup.':'Use the existing flashcard editor to continue editing this draft.'}</p>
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
      {copy&&<form className="planner-form" onSubmit={save}><label>Recovered deck name<NativeInput value={topic} onChange={event=>setTopic(event.currentTarget.value)} maxLength={120} required disabled={copying||copied}/></label>
        <NativeButton type="submit" disabled={copying||copied}>Copy supported saved cards</NativeButton>{message&&<p role="status">{message}</p>}</form>}
      <NativeButton type="button" disabled={copying} onClick={back}>Back to backups</NativeButton>
    </>
  );
}

function ManualDraftForm({draft,recovery,allowCopy,unowned}:{draft:Extract<ReturnType<Props['recovery']['getSnapshot']>,{status:'editor'}>['draft'];recovery:Props['recovery'];allowCopy:boolean;unowned:boolean}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[saved,setSaved]=useState(false);
  const pending=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!allowCopy||pending.current||saved)return;
    const values=new FormData(event.currentTarget);
    if(unowned&&!window.confirm('Only recover this untagged draft if it is your own work. Copy its text privately?'))return;
    pending.current=true;setBusy(true);setMessage('');
    try{
      const result=await recovery.saveManualCopy(String(values.get('topic')??''),draft.cards.map((_,index)=>({
        front:String(values.get('front-'+index)??''),back:String(values.get('back-'+index)??'')
      })));
      setMessage(result.message);setSaved(result.ok);
    }finally{pending.current=false;setBusy(false);}
  }
  return <form className="planner-form" onSubmit={submit}><fieldset disabled={busy||saved}>
    <legend>Restored draft</legend>
    <p>{allowCopy?'Copy the recovered text into a new private deck. The original backup, including any extra metadata, is retained.':'Edits here stay in this preview.'}</p>
    <label>Topic <NativeInput name="topic" defaultValue={draft.topic} maxLength={120} required /></label>
    {draft.cards.map((card,index)=><fieldset key={index}><legend>Card {index+1}</legend>
      <label>Front <NativeTextArea aria-label={'Card '+(index+1)+' front'} name={'front-'+index} defaultValue={card.front} maxLength={2000} required /></label>
      <label>Back <NativeTextArea aria-label={'Card '+(index+1)+' back'} name={'back-'+index} defaultValue={card.back} maxLength={20000} required /></label>
    </fieldset>)}
    {allowCopy&&<NativeButton type="submit" disabled={!draft.cards.length}>Save as private deck</NativeButton>}
  </fieldset>{message&&<p role="status">{message}</p>}
  <NativeButton type="button" disabled={busy} onClick={recovery.back}>Back to backups</NativeButton></form>;
}
export function DraftRecoveryEditor({ recovery, subjectId, accountReviewAvailable, allowCopy=false }: Props) {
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
        <DraftInspectionView key={state.inspection.id} inspection={state.inspection} back={recovery.back} copy={allowCopy&&recovery.canCopyStructured()?recovery.saveStructuredCopy:undefined} unowned={state.review.unowned} />
      )}
      {state.status === 'editor' && (
        <ManualDraftForm key={state.draft._backupId} draft={state.draft} recovery={recovery} allowCopy={allowCopy} unowned={state.review.unowned}/>
      )}
    </section>
  );
}
