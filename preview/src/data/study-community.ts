import { isRecord } from './legacy-snapshot.ts';
import { readForVerifiedAccount, type VerifiedStudyAccount, type VerifiedStudySession, type StudyReadResponse } from './verified-study-read.ts';
import { type AccountStudyWriter, type AccountWrite } from './account-study-writer.ts';
import { inspectCommunitySnapshot, importCommunityDeck, compareOwnCommunityDeck, restoreOwnCommunityDeck, type OwnDeckDiff, publishableCommunityDecks, publicDeckDraft, setDeckCommunityVisibility, type CommunityInspection, type PublicDeckDraft } from '../features/flashcards/community-model.ts';

type Query=PromiseLike<StudyReadResponse>&{insert(value:Record<string,unknown>):Query;update(value:Record<string,unknown>):Query;delete():Query;select(columns:string):Query;eq(column:string,value:string):Query;order(column:string,options:{ascending:boolean}):Query;or(filters:string):Query;limit(count:number):Query;abortSignal(signal:AbortSignal):Query;maybeSingle():PromiseLike<StudyReadResponse>};
export type CommunityClient={from(table:'community_decks'|'community_reports'):Query;rpc?(name:'increment_community_copies',args:{p_id:string}):PromiseLike<StudyReadResponse>};
export type CommunityEntry={id:string;title:string;subject:string;author:string;count:number;copies:number;updated:string;mine:boolean};
export type CommunityReview={entry:CommunityEntry;inspection:CommunityInspection;ownDiff?:OwnDeckDiff};
export type CommunityPublishReview={draft:PublicDeckDraft;existing:CommunityEntry|null};
export type CommunityPublishResult={status:'published'|'unpublished'|'unconfirmed'|'partial'|'cancelled'|'unavailable'|'conflict'|'rejected';message?:string};
const columns='id,owner_id,deck_id,owner_name,subject_name,topic,card_count,copies,updated_at';
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
function entryOf(v:unknown,owner:string):CommunityEntry|null{
 if(!isRecord(v)||!uuid(v.id)||!uuid(v.owner_id)||typeof v.topic!=='string'||!v.topic.trim()||v.topic.length>120||typeof v.owner_name!=='string'||v.owner_name.length>40||typeof v.subject_name!=='string'||v.subject_name.length>120||typeof v.card_count!=='number'||!Number.isSafeInteger(v.card_count)||v.card_count<1||typeof v.copies!=='number'||!Number.isSafeInteger(v.copies)||v.copies<0||typeof v.updated_at!=='string'||!Number.isFinite(Date.parse(v.updated_at)))return null;
 return {id:v.id,title:v.topic,subject:v.subject_name,author:v.owner_name,count:v.card_count,copies:v.copies,updated:v.updated_at,mine:v.owner_id===owner};
}
export function createStudyCommunity(client:CommunityClient,session:VerifiedStudySession,writer:Pick<AccountStudyWriter,'commit'>){
 const visible=new WeakMap<CommunityEntry,VerifiedStudyAccount>(),reviewed=new WeakMap<CommunityReview,{account:VerifiedStudyAccount;fingerprint:string;deckId?:string}>(),publishReviews=new WeakMap<CommunityPublishReview,{account:VerifiedStudyAccount;fingerprint:string}>();
 let changing=false;
 const reported=new Set<string>();
 function confirmedOwner(owner:string){const current=session.getSnapshot();return current.status==='account'&&current.accountId===owner&&current.cloud.status==='ready'&&current.cloud.ownerId===owner?current:null;}
 async function mutation(account:VerifiedStudyAccount,query:()=>PromiseLike<StudyReadResponse>,decode:(data:unknown)=>boolean):Promise<CommunityPublishResult>{
  if(session.getSnapshot()!==account)return {status:'cancelled'};
  try{const response=await query();if(session.getSnapshot()!==account||response.error!=null||!decode(response.data))return {status:'unconfirmed'};return {status:'published'};}catch{return {status:'unconfirmed'};}
 }
 return {
  publishable(){
   const account=session.getSnapshot();
   return account.status==='account'&&account.cloud.status==='ready'&&account.cloud.ownerId===account.accountId?publishableCommunityDecks(account.cloud.snapshot).map(d=>({id:d.id,title:d.topic,count:d.count,private:d.isPrivate})):[];
  },
  async preparePublish(deckId:string,author:string,signal?:AbortSignal){
   const account=session.getSnapshot();
   if(account.status!=='account'||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId||!uuid(account.accountId))return {status:'unavailable'} as const;
   const draft=publicDeckDraft(account.cloud.snapshot,deckId,author);
   if(!draft)return {status:'unavailable'} as const;
   return readForVerifiedAccount(session,account,s=>client.from('community_decks').select(columns).eq('owner_id',account.accountId).eq('deck_id',deckId).abortSignal(s).maybeSingle(),data=>{
    const existing=data===null?null:entryOf(data,account.accountId);
    if(data!==null&&(!existing||!existing.mine||!isRecord(data)||data.deck_id!==deckId))return {status:'unavailable'} as const;
    const review={draft,existing};publishReviews.set(review,{account,fingerprint:JSON.stringify(review)});return {status:'ready',review} as const;
   },signal);
  },
  async publish(review:CommunityPublishReview):Promise<CommunityPublishResult>{
   const account=session.getSnapshot();
   if(changing||account.status!=='account'||publishReviews.get(review)?.account!==account||publishReviews.get(review)?.fingerprint!==JSON.stringify(review)||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)return {status:'cancelled'};
   publishReviews.delete(review);changing=true;
   try{
    const owner=account.accountId,deckId=review.draft.deck.id,expected=JSON.stringify(review.draft);
    const saved=await writer.commit(account.cloud.revision,snapshot=>{
     const fresh=publicDeckDraft(snapshot,deckId,review.draft.author);
     if(!fresh||JSON.stringify(fresh)!==expected)return {error:'The deck changed. Review it again before publishing.'};
     return setDeckCommunityVisibility(snapshot,deckId,false);
    });
    if(saved.status!=='saved')return {status:saved.status==='rejected'?'rejected':saved.status==='conflict'?'conflict':'unconfirmed',...(saved.status==='rejected'?{message:saved.message}:{})};
    const current=confirmedOwner(owner);
    if(!current||current.cloud.status!=='ready'||current.cloud.revision!==saved.revision)return {status:'partial',message:'Visibility was saved, but the public copy was not confirmed. Review Community after signing in.'};
    const updated=new Date(Math.max(Date.now(),review.existing?Date.parse(review.existing.updated)+1:0)).toISOString();
    const payload={owner_id:owner,deck_id:deckId,owner_name:review.draft.author,subject_name:review.draft.subject,topic:review.draft.deck.topic,card_count:review.draft.deck.count,snapshot:review.draft.deck.snapshot,updated_at:updated};
    const previous=review.existing;
    const result=await mutation(current,()=>previous?client.from('community_decks').update(payload).eq('id',previous.id).eq('owner_id',owner).eq('deck_id',deckId).eq('updated_at',previous.updated).select(columns).maybeSingle():client.from('community_decks').insert(payload).select(columns).maybeSingle(),data=>{const entry=entryOf(data,owner);return !!entry&&entry.mine&&entry.count===payload.card_count&&entry.title===payload.topic&&entry.author===payload.owner_name&&entry.subject===payload.subject_name&&Date.parse(entry.updated)===Date.parse(updated)&&isRecord(data)&&data.deck_id===deckId&&(!previous||entry.id===previous.id);});
    return result.status==='published'?result:{status:'partial',message:'Deck visibility was saved, but the public copy was not confirmed. Reload Community before retrying.'};
   }finally{changing=false;}
  },
  async unpublish(review:CommunityReview):Promise<CommunityPublishResult>{
   const account=session.getSnapshot();
   if(changing||account.status!=='account'||(reviewed.get(review)?.account!==account||reviewed.get(review)?.fingerprint!==JSON.stringify(review))||!review.entry.mine||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)return {status:'cancelled'};
   reviewed.delete(review);changing=true;
   try{
    const owner=account.accountId;
    // Re-fetch the exact owned row and resolve its original deck ID; the
    // review object never contains a provider-controlled action or owner ID.
    const found=await readForVerifiedAccount(session,account,s=>client.from('community_decks').select(columns).eq('id',review.entry.id).eq('owner_id',owner).abortSignal(s).maybeSingle(),data=>{
     const entry=entryOf(data,owner);
     return entry&&entry.mine&&entry.id===review.entry.id&&entry.updated===review.entry.updated&&isRecord(data)&&typeof data.deck_id==='string'?{status:'ready' as const,deckId:data.deck_id}:{status:'unavailable' as const};
    });
    if(found.status!=='ready')return {status:'conflict'};
    const saved=await writer.commit(account.cloud.revision,snapshot=>setDeckCommunityVisibility(snapshot,found.deckId,true));
    if(saved.status!=='saved')return {status:saved.status==='rejected'?'rejected':'unconfirmed',...(saved.status==='rejected'?{message:saved.message}:{})};
    const current=confirmedOwner(owner);
    if(!current||current.cloud.status!=='ready'||current.cloud.revision!==saved.revision)return {status:'partial',message:'Private visibility was saved, but public removal was not confirmed.'};
    const result=await mutation(current,()=>client.from('community_decks').delete().eq('id',review.entry.id).eq('owner_id',owner).eq('deck_id',found.deckId).eq('updated_at',review.entry.updated).select(columns).maybeSingle(),data=>{const entry=entryOf(data,owner);return !!entry&&entry.mine&&entry.id===review.entry.id;});
    return result.status==='published'?{status:'unpublished'}:{status:'partial',message:'Private visibility was saved, but the public copy may still exist. Reload Community and retry removal.'};
   }finally{changing=false;}
  },
  async list(sort:'recent'|'popular',signal?:AbortSignal,search='',ownOnly=false){
   const account=session.getSnapshot();
   if(account.status!=='account')return {status:'unavailable'} as const;
   const term=search.trim().replace(/[^\p{L}\p{M}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').slice(0,100).trim();
   return readForVerifiedAccount(session,account,s=>{let q=client.from('community_decks').select(columns);if(term)q=q.or(['topic','subject_name','owner_name'].map(field=>field+'.ilike.%'+term+'%').join(','));if(ownOnly)q=q.eq('owner_id',account.accountId);return q.order(sort==='popular'?'copies':'updated_at',{ascending:false}).order('id',{ascending:true}).limit(60).abortSignal(s);},data=>{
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
    const deckId=typeof data.deck_id==='string'?data.deck_id:undefined;
    const ownDiff=current.mine&&deckId&&inspection.snapshot&&account.cloud.status==='ready'?compareOwnCommunityDeck(account.cloud.snapshot,{deckId,title:current.title,subject:current.subject},inspection.snapshot):undefined;
    const review={entry:current,inspection,...(ownDiff?{ownDiff}:{})};
    reviewed.set(review,{account,fingerprint:JSON.stringify(review),...(deckId?{deckId}:{})});
    return {status:'ready',review} as const;
   },signal);
  },
  async restore(review:CommunityReview):Promise<AccountWrite>{
   const account=session.getSnapshot(),record=reviewed.get(review);
   if(changing||account.status!=='account'||record?.account!==account||record.fingerprint!==JSON.stringify(review)||!record.deckId||!review.entry.mine||!review.ownDiff?.canRestore||!review.inspection.snapshot||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)return {status:'unavailable'};
   const source=review.inspection.snapshot,deckId=record.deckId;
   changing=true;reviewed.delete(review);
   try{
    const fresh=await readForVerifiedAccount(session,account,signal=>client.from('community_decks').select(columns+',snapshot').eq('id',review.entry.id).eq('owner_id',account.accountId).eq('deck_id',deckId).abortSignal(signal).maybeSingle(),data=>{
     const entry=entryOf(data,account.accountId);return entry?.mine&&entry.id===review.entry.id&&entry.updated===review.entry.updated&&isRecord(data)&&data.deck_id===deckId&&JSON.stringify(inspectCommunitySnapshot(data.snapshot))===JSON.stringify(review.inspection)?{status:'ready' as const}:{status:'unavailable' as const};
    });
    if(fresh.status!=='ready')return {status:'unavailable'};
    return await writer.commit(account.cloud.revision,snapshot=>restoreOwnCommunityDeck(snapshot,{deckId,title:review.entry.title,subject:review.entry.subject},source));
   }finally{changing=false;}
  },
  async report(review:CommunityReview){
   const account=session.getSnapshot(),record=reviewed.get(review);
   if(changing||account.status!=='account'||record?.account!==account||record.fingerprint!==JSON.stringify(review)||review.entry.mine||!uuid(account.accountId))return {status:'unavailable' as const};
   const key=account.accountId+':'+review.entry.id;if(reported.has(key))return {status:'already-submitted' as const};
   changing=true;try{
    const fresh=await readForVerifiedAccount(session,account,signal=>client.from('community_decks').select(columns).eq('id',review.entry.id).abortSignal(signal).maybeSingle(),data=>{
     const row=entryOf(data,account.accountId);return row&&!row.mine&&row.id===review.entry.id&&row.updated===review.entry.updated?{status:'ready' as const}:{status:'unavailable' as const};
    });
    if(fresh.status!=='ready'||session.getSnapshot()!==account)return {status:'unavailable' as const};
    // Legacy table is insert-only for reporters; do not request private report rows.
    reported.add(key);const result=await client.from('community_reports').insert({reporter_id:account.accountId,deck_row_id:review.entry.id});
    return {status:result.error==null&&session.getSnapshot()===account?'submitted' as const:'unconfirmed' as const};
   }catch{return {status:'unconfirmed' as const};}finally{changing=false;}
  },
  async copy(review:CommunityReview,title:string,subjectId:string):Promise<AccountWrite>{
   const account=session.getSnapshot();
   if(changing||account.status!=='account'||reviewed.get(review)?.account!==account||reviewed.get(review)?.fingerprint!==JSON.stringify(review)||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId||!review.inspection.snapshot)return {status:'unavailable'};
   const source=review.inspection.snapshot;
   reviewed.delete(review);changing=true;
   try{
    const saved=await writer.commit(account.cloud.revision,snapshot=>importCommunityDeck(snapshot,source,title,subjectId));
    const current=confirmedOwner(account.accountId);
    // The local copy is authoritative; popularity accounting is best-effort.
    // Do not retry an uncertain counter increment or send it under another account.
    if(saved.status==='saved'&&!review.entry.mine&&current?.cloud.status==='ready'&&current.cloud.revision===saved.revision&&client.rpc){
     try{await client.rpc('increment_community_copies',{p_id:review.entry.id});}catch{/* The confirmed copy remains saved. */}
    }else if(saved.status==='rejected'&&session.getSnapshot()===account){reviewed.set(review,{account,fingerprint:JSON.stringify(review)});}
    return saved;
   }finally{changing=false;}
  }
 };
}
