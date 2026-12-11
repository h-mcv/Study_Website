import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord,type LegacyStudySnapshot} from './legacy-snapshot.ts';

import {decodeActionPayload,decodeActionSettings,type ActionPayload} from '../../../supabase/functions/admin-api/announcement-actions.ts';
import {invalidatePlans} from '../features/classes/class-topic-commands.ts';
import {dateKey} from '../features/exam-prep/prep-model.ts';
export type Announcement=Readonly<{id:number;message:string;createdAt:string}&({kind:'banner'|'popup'}|{kind:'action';payload:ActionPayload})>;
const validId=(id:unknown):id is number=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0;
export function decodeAnnouncements(value:unknown,allowActions=false):Announcement[]|null{
 if(!Array.isArray(value)||value.length>100)return null;
 const ids=new Set<number>(),out:Announcement[]=[];
 for(const raw of value){
  if(!isRecord(raw)||!validId(raw.id)||ids.has(raw.id)||raw.active!==true||typeof raw.created_at!=='string'||!Number.isFinite(Date.parse(raw.created_at)))return null;
  ids.add(raw.id);
  if(raw.kind!=='banner'&&raw.kind!=='popup'&&!(allowActions&&raw.kind==='action'))continue;
  if(typeof raw.message!=='string'||!raw.message.trim()||raw.message.length>2000)return null;
  const base={id:raw.id,message:raw.message,createdAt:raw.created_at};
  if(raw.kind==='action'){const payload=decodeActionPayload(raw.payload);if(payload)out.push(Object.freeze({...base,kind:'action',payload}));}
  else if(raw.kind==='banner'||raw.kind==='popup')out.push(Object.freeze({...base,kind:raw.kind}));
 }
 return out.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||b.id-a.id);
}
export function announcementSeen(settings:Record<string,unknown>,id:number){
 const seen=settings.dismissedAnnouncementIds;
 return Array.isArray(seen)&&seen.some(value=>value===id||value===String(id));
}
export function dismissAnnouncement(snapshot:LegacyStudySnapshot,id:number):{snapshot:LegacyStudySnapshot}|{error:string}{
 const seen=snapshot.settings.dismissedAnnouncementIds;
 if(!validId(id)||seen!==undefined&&!Array.isArray(seen))return {error:'Saved announcement preferences need review.'};
 if(announcementSeen(snapshot.settings,id))return {snapshot};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,dismissedAnnouncementIds:[...(Array.isArray(seen)?seen:[]),id]}}};
}
/** Settings and dismissal use one revision-checked account write. */
export function applyAnnouncementAction(snapshot:LegacyStudySnapshot,item:Announcement,index:number,today=dateKey()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!validId(item.id)||item.kind!=='action'||!Number.isSafeInteger(index)||index<0||announcementSeen(snapshot.settings,item.id))return {error:'This announcement is no longer available.'};
 const payload=decodeActionPayload(item.payload),button=payload?.buttons[index],patch=decodeActionSettings(button?.settings);
 if(!patch)return {error:'This announcement choice is invalid.'};
 const dismissed=dismissAnnouncement(snapshot,item.id);
 if('error' in dismissed)return dismissed;
 const settings={...dismissed.snapshot.settings,...patch};
 if(Object.hasOwn(patch,'studyPlanningMode')){
  const plans=invalidatePlans(snapshot.studyPlans,today);
  if('error' in plans)return {error:plans.error??'Saved plans need recovery.'};
  return {snapshot:{...dismissed.snapshot,settings:{...settings,studyEngineDisabled:patch.studyPlanningMode==='none'},...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
 }
 return {snapshot:{...dismissed.snapshot,settings}};
}
type Result={status:'ready';announcements:Announcement[]}|{status:'unavailable'|'cancelled'};
/** RLS chooses which active notices a caller may see. Do not fetch target
 * email arrays, other user data, or any admin-only columns. No writes. */
export function createAnnouncements(auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,session:VerifiedStudySession,config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch){
 return async function load(signal:AbortSignal):Promise<Result>{
  const baseline=session.getSnapshot();
  if(signal.aborted||baseline.status!=='guest'&&baseline.status!=='account')return {status:'cancelled'};
  const controller=new AbortController(),cancel=()=>controller.abort(),current=()=>!signal.aborted&&!controller.signal.aborted&&session.getSnapshot()===baseline;
  const unsubscribe=session.subscribe(()=>{if(session.getSnapshot()!==baseline)cancel();});
  signal.addEventListener('abort',cancel,{once:true});
  try{
   const headers=new Headers({apikey:config.publicKey,accept:'application/json'});
   if(baseline.status==='account'){
    const cached=await auth.getSession(),token=cached.data.session?.access_token;
    if(!current())return {status:'cancelled'};
    if(cached.error||!token||cached.data.session?.user.id!==baseline.accountId)return {status:'unavailable'};
    const verified=await auth.getUser(token);
    if(!current())return {status:'cancelled'};
    if(verified.error||verified.data.user?.id!==baseline.accountId)return {status:'unavailable'};
    headers.set('authorization','Bearer '+token);
   }
   if(!current())return {status:'cancelled'};
   const url=new URL('/rest/v1/announcements',config.projectUrl);
   url.searchParams.set('select',baseline.status==='account'?'id,kind,message,active,created_at,payload':'id,kind,message,active,created_at');url.searchParams.set('active','eq.true');url.searchParams.set('order','created_at.desc,id.desc');url.searchParams.set('limit','100');
   const response=await transport(url,{method:'GET',headers,signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error'});
   if(!current())return {status:'cancelled'};
   if(!response.ok)return {status:'unavailable'};
   const rows=decodeAnnouncements(await response.json(),baseline.status==='account');
   if(!current())return {status:'cancelled'};
   return rows?{status:'ready',announcements:rows}:{status:'unavailable'};
  }catch{return {status:current()?'unavailable':'cancelled'};}
  finally{unsubscribe();signal.removeEventListener('abort',cancel);}
 };
}
export type AnnouncementReader=ReturnType<typeof createAnnouncements>;

/** Public standalone routes are intentionally anonymous, even if a browser has
 * a cached account session. Only untargeted broadcasts can be selected. */
export function createPublicAnnouncements(config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch):AnnouncementReader{
 return async signal=>{
  if(signal.aborted)return {status:'cancelled'};
  try{
   const url=new URL('/rest/v1/announcements',config.projectUrl);
   url.searchParams.set('select','id,kind,message,active,created_at');
   url.searchParams.set('active','eq.true');url.searchParams.set('target_emails','is.null');
   url.searchParams.set('order','created_at.desc,id.desc');url.searchParams.set('limit','100');
   const response=await transport(url,{method:'GET',headers:new Headers({apikey:config.publicKey,accept:'application/json'}),signal,credentials:'omit',cache:'no-store',redirect:'error'});
   if(signal.aborted)return {status:'cancelled'};
   if(!response.ok)return {status:'unavailable'};
   const rows=decodeAnnouncements(await response.json());
   if(signal.aborted)return {status:'cancelled'};
   return rows?{status:'ready',announcements:rows}:{status:'unavailable'};
  }catch{return {status:signal.aborted?'cancelled':'unavailable'};}
 };
}
