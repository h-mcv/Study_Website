import { useEffect, useState, useSyncExternalStore } from 'react';
import { NativeSelect } from '../../ui/native-controls';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { type createStudySession } from '../../data/study-session';
import { type AccountStudyWriter } from '../../data/account-study-writer';
import { createDraftRecovery } from './draft-recovery';
import { DraftRecoveryEditor } from './DraftRecoveryEditor';

export function AccountDraftRecovery({session,writer,snapshot}:{session:ReturnType<typeof createStudySession>;writer:AccountStudyWriter;snapshot:LegacyStudySnapshot}){
  const identity=useSyncExternalStore(session.subscribe,session.getSnapshot);
  const [subject,setSubject]=useState('');
  const [recovery,setRecovery]=useState<ReturnType<typeof createDraftRecovery>|null>(null);
  const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.flatMap(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'?[{id:s.id,name:s.name}]:[]):[];
  useEffect(()=>{
    try{
      const next=createDraftRecovery(session,{indexedDB:window.indexedDB,storage:window.localStorage},writer);
      setRecovery(next);
      return ()=>next.close();
    }catch{setRecovery(null);}
  },[session,writer,subject]);
  return <details className="planner-form"><summary>Recover unsaved flashcard drafts</summary>
    <p>Search backups stored on this browser and origin. This does not scan other devices or the original live website from a staging domain.</p>
    <label>Draft subject<NativeSelect value={subject} onChange={event=>setSubject(event.currentTarget.value)}>
      <option value="">General</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
    </NativeSelect></label>
    {recovery?<DraftRecoveryEditor key={subject} recovery={recovery} subjectId={subject} accountReviewAvailable={identity.status==='account'} allowCopy={identity.status==='account'&&identity.cloud.status==='ready'}/>:<p role="status">Browser draft recovery is unavailable.</p>}
  </details>;
}
