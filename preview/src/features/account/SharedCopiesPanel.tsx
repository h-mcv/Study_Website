import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { type createStudySharedCopies, type SharedCopy } from '../../data/study-shared-copies.ts';
import { type VerifiedStudySession } from '../../data/verified-study-read.ts';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { downloadStudyBackup } from './download-study-backup.ts';

type Props = { service: ReturnType<typeof createStudySharedCopies>; session: VerifiedStudySession };
type Loaded = Extract<Awaited<ReturnType<Props['service']['inspect']>>, { status: 'ready' }>;
const labels = { community: 'Community copies', legacy: 'Older shared sets' };
const messages = {
  unavailable: 'The current account deck could not be checked.',
  missing: 'The account copy has no matching deck.',
  deleted: 'This deck has a deletion record in your account.',
  ambiguous: 'The current deck could not be matched reliably.',
  identified: 'Compared with the matching deck in your account.'
};

function RestoreForm({service,inspection,snapshot,onSaved}:{service:Props['service'];inspection:Loaded['inspection'];snapshot:LegacyStudySnapshot;onSaved:()=>void}){
  const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.flatMap(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'&&s.active!==false?[{id:s.id,name:s.name}]:[]):[];
  const matches=subjects.filter(s=>s.name.trim().toLowerCase()===inspection.copy.subject.trim().toLowerCase());
  const [title,setTitle]=useState((inspection.copy.topic.slice(0,108)+' (recovered)').slice(0,120));
  const [subject,setSubject]=useState(matches.length===1?matches[0]!.id:'');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const pending=useRef(false);
  async function restore(missingOnly:boolean){
    if(pending.current||!window.confirm(missingOnly?'Append only the listed missing cards to your private deck? Existing cards and the shared backup will not change.':'Save this backup as a new private deck? Existing decks and the shared copy will stay unchanged.'))return;
    pending.current=true;setBusy(true);setMessage('');
    try{
      const result=await service.restore(inspection,title,subject,missingOnly);
      if(result.status==='saved')onSaved();
      else setMessage('message' in result?result.message:'The copy could not be confirmed. Refresh account data and review the backup again.');
    }finally{pending.current=false;setBusy(false);}
  }
  return <form className="planner-form" onSubmit={(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();void restore(false);}}>
    {!!inspection.missingPrompts?.length&&<section><h5>Missing cards in your private deck</h5><p>Only new, non-conflicting prompts will be appended, without section placement. Existing cards remain unchanged.</p>
      <details><summary>Review {inspection.missingPrompts.length} missing cards</summary><ul>{inspection.missingPrompts.map((prompt,index)=><li key={index}>{prompt}</li>)}</ul></details>
      <NativeButton type="button" disabled={busy} onClick={()=>void restore(true)}>Restore missing cards</NativeButton>
    </section>}
    <p>Restore the complete supported backup as a separate private deck. No existing deck will be replaced.</p>
    <label>Recovered deck name<NativeInput value={title} onChange={event=>setTitle(event.currentTarget.value)} maxLength={120} required disabled={busy}/></label>
    <label>Recovery subject<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)} disabled={busy}><option value="">General</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label>
    <NativeButton type="submit" disabled={busy||!title.trim()}>Restore private copy</NativeButton>
    {message&&<p role="status">{message}</p>}
  </form>;
}
function CopyList({ service, kind, snapshot }: { service: Props['service']; kind: SharedCopy['kind']; snapshot:LegacyStudySnapshot|null }) {
  const [entries, setEntries] = useState<SharedCopy[] | null>(null);
  const [next, setNext] = useState<SharedCopy | null>(null);
  const [selected, setSelected] = useState<Loaded['inspection'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  function begin() {
    current.current?.abort();
    const request = new AbortController();
    current.current = request;
    setFeedback('');
    setLoading(true);
    return request;
  }

  async function list(before?: SharedCopy) {
    const request = begin();
    const result = await service.list(kind, before, request.signal);
    if (request.signal.aborted) return;
    setLoading(false);
    if (result.status === 'ready') {
      setEntries(previous => before ? [...(previous ?? []), ...result.entries] : result.entries);
      setNext(result.next);
    } else setFeedback('This source could not be checked.');
  }

  async function inspect(entry: SharedCopy) {
    const request = begin();
    const result = await service.inspect(entry, request.signal);
    if (request.signal.aborted) return;
    setLoading(false);
    if (result.status === 'ready') setSelected(result.inspection);
    else setFeedback('This saved copy could not be read. Reload the list to check again.');
  }

  function download() {
    if (!selected) return;
    const content = service.export(selected);
    if (content !== null) downloadStudyBackup(content, 'studylc-shared-copy-' + selected.copy.id + '.json');
    else setFeedback('Reload this source to download a copy.');
  }

  return (
    <section>
      <h3>{labels[kind]}</h3>
      {loading && <p role="status">Reading saved copies…</p>}
      {feedback && <p role="status">{feedback}</p>}
      {selected ? (
        <>
          <h4>{selected.copy.topic}</h4>
          <p>{selected.totalCards} saved cards. {messages[selected.comparison.target]}</p>
          {selected.comparison.target === 'identified' && (
            <ul>
              <li>Matching cards: {selected.comparison.counts.matching}</li>
              <li>Cards only in this backup: {selected.comparison.counts.sourceOnly}</li>
              <li>Same prompt with different content: {selected.comparison.counts.different}</li>
            </ul>
          )}
          {selected.comparison.counts.unreadable > 0 && <p>Incomplete cards in this copy: {selected.comparison.counts.unreadable}</p>}
          {selected.canRestore&&snapshot&&<RestoreForm key={selected.copy.id} service={service} inspection={selected} snapshot={snapshot} onSaved={()=>{setSelected(null);setEntries(null);setNext(null);setFeedback('Recovery saved. Original shared copies are unchanged.');}}/>}
          {selected.canRestore===false&&<p>This backup contains unsupported content. Download it to keep the original data.</p>}
          <NativeButton type="button" onClick={download}>Download shared copy</NativeButton>
          <NativeButton type="button" onClick={() => setSelected(null)}>Back to shared copies</NativeButton>
        </>
      ) : (
        <>
          <NativeButton type="button" disabled={loading} onClick={() => void list()}>Find {labels[kind].toLowerCase()}</NativeButton>
          {entries && (entries.length ? (
            <ul>{entries.map(entry => (
              <li key={entry.id}>
                <NativeButton type="button" disabled={loading} onClick={() => void inspect(entry)}>
                  View {entry.topic}{entry.subject && ' (' + entry.subject + ')'}
                </NativeButton>
              </li>
            ))}</ul>
          ) : <p>No saved copies are available from this source.</p>)}
          {next && <NativeButton type="button" disabled={loading} onClick={() => void list(next)}>Find more {labels[kind].toLowerCase()}</NativeButton>}
        </>
      )}
    </section>
  );
}

export function SharedCopiesPanel({ service, session }: Props) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const title = useId();
  if (snapshot.status !== 'account') return null;
  return (
    <section aria-labelledby={title} key={snapshot.accountId}>
      <h2 id={title}>Recover from shared copies</h2>
      <CopyList service={service} kind="community" snapshot={snapshot.cloud.status==='ready'?snapshot.cloud.snapshot:null} />
      <CopyList service={service} kind="legacy" snapshot={snapshot.cloud.status==='ready'?snapshot.cloud.snapshot:null} />
    </section>
  );
}
