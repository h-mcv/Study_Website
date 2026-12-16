import { isRecord } from './legacy-snapshot.ts';
import { sameStudyData } from './study-recovery.ts';
import { type StudySessionState } from './study-session.ts';
import { documentUrl, validPaperIdentity, type PaperDocument } from '../features/papers/paper-catalogue.ts';
import { readPaperDraft, type PaperDraft } from '../features/papers/paper-workspace.ts';

type Row={user_id:string;exam_file:string;answers:PaperDraft['data'];updated_at:string};
type Reply={data:unknown;error:unknown};
interface Filter {eq(column:string,value:string):Filter;select(columns:string):Filter;maybeSingle():PromiseLike<Reply>;}
export interface PaperAnswerClient {
 from(table:'exam_paper_answers'):{select(columns:string):Filter;insert(row:Row):Filter;update(row:Pick<Row,'answers'|'updated_at'>):Filter};
}
export type PaperAnswerBaseline=Readonly<{status:'absent'}|{status:'ready';draft:PaperDraft}>;
type Read={status:'ready';baseline:PaperAnswerBaseline}|{status:'unavailable'};
type Save={status:'saved';baseline:PaperAnswerBaseline}|{status:'conflict'|'unconfirmed'|'unavailable'};
const columns='user_id,exam_file,answers,updated_at';
function parseRow(raw:unknown,owner:string,file:string){
 if(!isRecord(raw)||raw.user_id!==owner||raw.exam_file!==file||typeof raw.updated_at!=='string')return null;
 const draft=readPaperDraft({updatedAt:Date.parse(raw.updated_at),data:raw.answers});
 return draft?{draft,revision:raw.updated_at}:null;
}
/** Reuse the legacy per-paper table without upserting over another device's work.
 * Baselines are opaque, owner/file-scoped and consumed on dispatch. */
export function createPaperAnswerService(client:PaperAnswerClient,session:{getSnapshot():StudySessionState}){
 const reviewed=new WeakMap<PaperAnswerBaseline,{state:StudySessionState;file:string;revision:string|null}>();
 let busy=false;
 function active(){const state=session.getSnapshot();return state.status==='account'?state:null;}
 function valid(document:PaperDocument){try{return document.kind==='paper'&&(document.generated?validPaperIdentity(document):!!documentUrl(document)&&document.id.startsWith(document.cycle+'/'));}catch{return false;}}
 function issue(state:StudySessionState,file:string,row:ReturnType<typeof parseRow>):PaperAnswerBaseline{
  const baseline:PaperAnswerBaseline=Object.freeze(row?{status:'ready',draft:row.draft}:{status:'absent'});
  reviewed.set(baseline,{state,file,revision:row?.revision??null});
  return baseline;
 }
 return {
  async read(document:PaperDocument):Promise<Read>{
   const state=active();
   if(!state||!valid(document))return {status:'unavailable'};
   try{
    const result=await client.from('exam_paper_answers').select(columns).eq('user_id',state.accountId).eq('exam_file',document.id).maybeSingle();
    if(session.getSnapshot()!==state||result.error!=null)return {status:'unavailable'};
    const row=result.data===null?null:parseRow(result.data,state.accountId,document.id);
    if(result.data!==null&&!row)return {status:'unavailable'};
    return {status:'ready',baseline:issue(state,document.id,row)};
   }catch{return {status:'unavailable'};}
  },
  async save(document:PaperDocument,baseline:PaperAnswerBaseline,draft:PaperDraft,now=Date.now()):Promise<Save>{
   const state=active(),source=reviewed.get(baseline),parsed=readPaperDraft(draft);
   if(busy||!state||!source||source.state!==state||source.file!==document.id||!valid(document)||!parsed||!Number.isSafeInteger(now)||now<0)return {status:'unavailable'};
   let answers:PaperDraft['data'],revision:string;
   try{
    const json=JSON.stringify(parsed.data);
    if(json.length>16*1024*1024)return {status:'unavailable'};
    answers=JSON.parse(json);
    // Always advance beyond the old millisecond, including legacy sub-ms timestamps.
    revision=new Date(Math.max(now,source.revision?Date.parse(source.revision)+1:0)).toISOString();
   }catch{return {status:'unavailable'};}
   busy=true;reviewed.delete(baseline);
   try{
    const table=client.from('exam_paper_answers');
    const result=source.revision===null
     ?await table.insert({user_id:state.accountId,exam_file:document.id,answers,updated_at:revision}).select(columns).maybeSingle()
     :await table.update({answers,updated_at:revision}).eq('user_id',state.accountId).eq('exam_file',document.id).eq('updated_at',source.revision).select(columns).maybeSingle();
    if(session.getSnapshot()!==state)return {status:'unconfirmed'};
    if(result.error!=null)return {status:isRecord(result.error)&&result.error.code==='23505'?'conflict':'unconfirmed'};
    if(result.data===null)return {status:'conflict'};
    const row=parseRow(result.data,state.accountId,document.id);
    if(!row||Date.parse(row.revision)!==Date.parse(revision)||!sameStudyData(row.draft.data,answers))return {status:'unconfirmed'};
    return {status:'saved',baseline:issue(state,document.id,row)};
   }catch{return {status:'unconfirmed'};}
   finally{busy=false;}
  }
 };
}
export type PaperAnswerService=ReturnType<typeof createPaperAnswerService>;
