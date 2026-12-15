import {useState,useSyncExternalStore} from 'react';
import {Button} from '../../ui/controls';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {improvementReporterReady,subscribeImprovementReporter,submitImprovementRequest,type ImprovementRequest} from '../../data/improvement-queue';
const messages={submitted:'Request received (or already queued recently). Thank you!', 'sign-in':'Sign in to your StudyLC account to submit a request.',invalid:'Enter a description between 10 and 1,000 characters.',limited:'You have reached the daily request limit. Try again tomorrow.',unavailable:'Could not submit the request. Please try again later.'};
export function ImprovementRequestButton({courseCode,courseTitle,aiReport=false}:{courseCode?:string;courseTitle?:string;aiReport?:boolean}){
 const ready=useSyncExternalStore(subscribeImprovementReporter,improvementReporterReady,()=>false);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[message,setMessage]=useState(''),[detail,setDetail]=useState(''),[kind,setKind]=useState<'feature'|'error'>(aiReport?'error':'feature');
 const label=courseCode?'Request deep review':aiReport?'Report incorrect AI response':'Suggest a change';
 async function submit(){
  if(busy||sent)return;
  setBusy(true);setMessage('');
  const row:ImprovementRequest=courseCode?{kind:'course_research',area:'course',course_code:courseCode}:kind==='feature'?{kind:'feature',area:'dashboard',detail}:{kind:'error',area:aiReport?'ai':'dashboard',signal:'user-report',detail};
  try{const result=await submitImprovementRequest(row);setMessage(messages[result]);setSent(result==='submitted');}finally{setBusy(false);}
 }
 function close(){if(!busy){setOpen(false);setMessage('');setSent(false);setDetail('');}}
 return <><Button size="sm" variant="outline" onClick={()=>setOpen(true)}>{label}</Button>{open&&<LegacyDialog label={label} close={close}><div className="sl-stack"><h2>{label}</h2>{!ready?<p>Sign in to a connected account to submit a request. Demo mode cannot submit requests.</p>:sent?null:courseCode?<p>Request more detailed, source-checked research about {courseTitle||courseCode} ({courseCode}), including curriculum, progression and student experiences where available.</p>:<form className="sl-stack" onSubmit={event=>{event.preventDefault();void submit();}}>{!aiReport&&<label>Type <select value={kind} onChange={event=>setKind(event.target.value==='error'?'error':'feature')}><option value="feature">Feature or improvement</option><option value="error">Bug or incorrect AI answer</option></select></label>}<label>{kind==='feature'?'What would you like to change?':'What happened, and what should have happened?'}<textarea rows={5} value={detail} required minLength={10} maxLength={1000} onChange={event=>setDetail(event.target.value)} style={{width:'100%'}}/></label><p className="small">Do not include names, account details, passwords, private schoolwork or AI transcripts.</p><Button type="submit" loading={busy} disabled={detail.trim().length<10}>Submit request</Button></form>}{message&&<p role="status">{message}</p>}<div className="university-actions">{ready&&courseCode&&!sent&&<Button loading={busy} onClick={()=>void submit()}>Request research</Button>}<Button variant="ghost" disabled={busy} onClick={close}>{sent?'Done':'Close'}</Button></div></div></LegacyDialog>}</>;
}
