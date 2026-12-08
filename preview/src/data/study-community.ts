import { isRecord } from './legacy-snapshot.ts';
import { readForVerifiedAccount, type VerifiedStudyAccount, type VerifiedStudySession, type StudyReadResponse } from './verified-study-read.ts';
import { type AccountStudyWriter, type AccountWrite } from './account-study-writer.ts';
import { inspectCommunitySnapshot, importCommunityDeck, type CommunityInspection } from '../features/flashcards/community-model.ts';

type Query=PromiseLike<StudyReadResponse>&{select(columns:string):Query;eq(column:string,value:string):Query;order(column:string,options:{ascending:boolean}):Query;limit(count:number):Query;abortSignal(signal:AbortSignal):Query;maybeSingle():PromiseLike<StudyReadResponse>};
export type CommunityClient={from(table:'community_decks'):Query};
export type CommunityEntry={id:string;title:string;subject:string;author:string;count:number;copies:number;updated:string;mine:boolean};
export type CommunityReview={entry:CommunityEntry;inspection:CommunityInspection};
const columns='id,owner_id,deck_id,owner_name,subject_name,topic,card_count,copies,updated_at';
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
function entryOf(v:unknown,owner:string):CommunityEntry|null{
 if(!isRecord(v)||!uuid(v.id)||!uuid(v.owner_id)||typeof v.topic!=='string'||!v.topic.trim()||v.topic.length>120||typeof v.owner_name!=='string'||v.owner_name.length>40||typeof v.subject_name!=='string'||v.subject_name.length>120||typeof v.card_count!=='number'||!Number.isSafeInteger(v.card_count)||v.card_count<1||typeof v.copies!=='number'||!Number.isSafeInteger(v.copies)||v.copies<0||typeof v.updated_at!=='string'||!Number.isFinite(Date.parse(v.updated_at)))return null;
 return {id:v.id,title:v.topic,subject:v.subject_name,author:v.owner_name,count:v.card_count,copies:v.copies,updated:v.updated_at,mine:v.owner_id===owner};
}
export function createStudyCommunity(client:CommunityClient,session:VerifiedStudySession,writer:Pick<AccountStudyWriter,'commit'>){
 const visible=new WeakMap<CommunityEntry,VerifiedStudyAccount>(),reviewed=new WeakMap<CommunityReview,VerifiedStudyAccount>();
 return {
  async list(sort:'recent'|'popular',signal?:AbortSignal){
   const account=session.getSnapshot();
   if(account.status!=='account')return {status:'unavailable'} as const;
   return readForVerifiedAccount(session,account,s=>client.from('community_decks').select(columns).order(sort==='popular'?'copies':'updated_at',{ascending:false}).order('id',{ascending:true}).limit(60).abortSignal(s),data=>{
    if(!Array.isArray(data))return {status:'unavailable'} as const;
    const entries=data.slice(0,60).flatMap(row=>{const entry=entryOf(row,account.accountId);return entry?[entry]:[];});
    for(const entry of entries)visible.set(entry,account);
    return {status:'ready',entries} as const;
   },signal);
  },
  async inspect(entry:CommunityEntry,signal?:AbortSignal){
   const account=session.getSnapshot();
   if(account.status!=='account'||visible.get(entry)!==account)return {status:'cancelled'} as const;
   return readForVerifiedAccount(session,account,s=>client.from('community_decks').select(columns+',snapshot').eq('id',entry.id).abortSignal(s).maybeSingle(),data=>{
    const current=entryOf(data,account.accountId);
    if(!current||current.id!==entry.id||current.updated!==entry.updated||current.count!==entry.count||!isRecord(data))return {status:'unavailable'} as const;
    const inspection=inspectCommunitySnapshot(data.snapshot);
    if(!inspection||inspection.total!==current.count)return {status:'unavailable'} as const;
    const review={entry:current,inspection};
    reviewed.set(review,account);
    return {status:'ready',review} as const;
   },signal);
  },
  async copy(review:CommunityReview,title:string,subjectId:string):Promise<AccountWrite>{
   const account=session.getSnapshot();
   if(account.status!=='account'||reviewed.get(review)!==account||account.cloud.status!=='ready'||!review.inspection.snapshot)return {status:'unavailable'};
   const source=review.inspection.snapshot;
   return writer.commit(account.cloud.revision,snapshot=>importCommunityDeck(snapshot,source,title,subjectId));
  }
 };
}
