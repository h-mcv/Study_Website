import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {authoriseGoogle,googleClientId,loadGoogle,readGoogleClassroomGrades,type GoogleGrade} from './google-integrations';
import {readGoogleGrades,type SavedGoogleGrade} from './google-grades';
export function GoogleClassroomGrades({snapshot,disabled,onSave}:{snapshot:LegacyStudySnapshot;disabled:boolean;onSave:(add:SavedGoogleGrade[],remove:string[])=>Promise<string>}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [grades,setGrades]=useState<GoogleGrade[]>([]),[selected,setSelected]=useState<string[]>([]),[mapping,setMapping]=useState<Record<string,string>>({});
 const live=useRef(true),pending=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord).flatMap(s=>typeof s.id==='string'&&typeof s.name==='string'&&s.active!==false?[{id:s.id,name:s.name}]:[]):[];
 const saved=readGoogleGrades(snapshot);
 async function read(){
  if(disabled||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   if(!ready){await loadGoogle();if(live.current)setReady(true);return;}
   const token=await authoriseGoogle('classroom');
   const result=await readGoogleClassroomGrades(token);
   if(live.current){
    setGrades(result);setSelected([]);
    const map:Record<string,string>={};
    for(const g of result){const prior=saved.find(r=>r.id===g.id),match=subjects.find(s=>s.name.trim().toLowerCase()===g.course.trim().toLowerCase());const id=prior?.subjectId??match?.id;if(id&&subjects.some(s=>s.id===id))map[g.id]=id;}
    setMapping(map);if(!result.length)setMessage('No returned assignments with numeric grades were found.');
   }
  }catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Classroom could not be read.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 const reviewed=grades.filter(g=>selected.includes(g.id)).map(g=>({...g,subjectId:mapping[g.id]??''}));
 async function save(add:SavedGoogleGrade[],remove:string[]){
  if(disabled||pending.current)return;pending.current=true;setBusy(true);setMessage('');
  try{const error=await onSave(add,remove);if(live.current){setMessage(error||'Classroom grades updated.');if(!error){setSelected([]);setGrades([]);}}}
  catch{if(live.current)setMessage('Save could not be confirmed. Refresh account data before retrying.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 if(!googleClientId&&!saved.length)return null;
 return <section className="settings-stack" aria-label="Google Classroom grades">
  <strong>Google Classroom grades</strong>
  <p className="small">Review returned marks and choose the matching StudyLC subject. Assignment marks appear separately in subject performance and Insights; they are not exam grades or CAO points.</p>
  {googleClientId&&<NativeButton type="button" disabled={disabled||busy||!subjects.length} onClick={()=>void read()}>{busy?'Working…':ready?'Find returned assignment grades':'Enable Classroom grade import'}</NativeButton>}
  {!subjects.length&&<p className="small">Add your subjects first.</p>}
  {grades.length>0&&<div className="card section">
   <div style={{maxHeight:300,overflowY:'auto',display:'grid',gap:12}}>
   {grades.map(g=><div key={g.id} className="settings-stack"><label><NativeInput type="checkbox" checked={selected.includes(g.id)} disabled={disabled||busy} onChange={event=>setSelected(old=>event.target.checked?[...old,g.id]:old.filter(id=>id!==g.id))}/> <strong>{g.title}</strong> · {g.earned}/{g.maximum}</label>
    <span className="small">{g.course} · last updated {g.date}</span>
    <label>StudyLC subject<NativeSelect value={mapping[g.id]??''} disabled={disabled||busy} onChange={event=>setMapping(old=>({...old,[g.id]:event.target.value}))}><option value="">Choose subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label>
   </div>)}</div>
   <NativeButton type="button" disabled={disabled||busy||!reviewed.length||reviewed.length>100||reviewed.some(g=>!g.subjectId)} onClick={()=>void save(reviewed,[])}>Save selected grades ({reviewed.length})</NativeButton>
   <NativeButton type="button" disabled={busy} onClick={()=>{setGrades([]);setSelected([]);}}>Cancel</NativeButton>
  </div>}
  {saved.length>0&&<details><summary>Manage {saved.length} saved Classroom grades</summary><div style={{maxHeight:240,overflowY:'auto'}}>{saved.map(g=><div key={g.id} className="settings-row"><span>{g.title} · {g.earned}/{g.maximum}</span><NativeButton type="button" disabled={disabled||busy} onClick={()=>void save([],[g.id])}>Remove</NativeButton></div>)}</div></details>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
