import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLegacyBoard } from './legacy-board.ts';
import { readInfoSections } from './structured-card-editor.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';
import { deckSyncStamp } from './flashcard-commands.ts';

type Row=Readonly<Record<string,unknown>>;
type Section={id:string;name:string;subs:{id:string;name:string}[]};
export type CommunityDeckSnapshot={cards:Row[];sections:Section[]};
export type CommunityInspection={total:number;preview:{front:string;back:string;type:string}[];snapshot:CommunityDeckSnapshot|null;reason:string|null};
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const safeId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(v);
const norm=(v:string)=>v.trim().toLowerCase();
function sectionsOf(value:unknown):Section[]|null{
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>100)return null;
 const ids=new Set<string>(),result:Section[]=[];
 for(const raw of value as unknown[]){
  if(!isRecord(raw)||!safeId(raw.id)||ids.has(raw.id)||!text(raw.name,100))return null;
  ids.add(raw.id);
  if(raw.subs!==undefined&&!Array.isArray(raw.subs))return null;
  const subs:Section['subs']=[];
  for(const sub of (Array.isArray(raw.subs)?raw.subs:[]) as unknown[]){
   if(!isRecord(sub)||!safeId(sub.id)||ids.has(sub.id)||!text(sub.name,100)||subs.length>=100)return null;
   ids.add(sub.id);subs.push({id:sub.id,name:sub.name});
  }
  result.push({id:raw.id,name:raw.name,subs});
 }
 return result;
}
function graphData(value:Row){
 const board=value.board;
 if(!isRecord(board)||!Array.isArray(board.shapes)||board.shapes.length>1000)return null;
 const original=board.shapes as unknown[];
 const parsed=readLegacyBoard(board);
 if(!parsed||parsed.skipped||!parsed.shapes.length)return null;
 const shapes:Row[]=parsed.shapes.map((shape,i)=>{
  const raw=original[i] as Row;
  const style={id:'shape-'+(i+1),color:shape.color,sw:shape.width,dash:shape.dash};
  if(shape.kind==='image')return {...style,t:'image',src:shape.url,x:shape.at[0],y:shape.at[1],w:shape.size[0],h:shape.size[1],text:shape.text,fs:shape.font};
  if(shape.kind==='text')return {...style,t:'text',x:shape.at[0],y:shape.at[1],text:shape.text,fs:shape.font};
  if(shape.kind==='box')return {...style,t:shape.type,x:shape.at[0],y:shape.at[1],w:shape.size[0],h:shape.size[1],fill:shape.fill===1?2:shape.fill>0?1:0,text:shape.text,fs:shape.font};
  if(raw.t==='pen')return {...style,t:'pen',pts:shape.points};
  const a=shape.points[0]!,b=shape.points.at(-1)!;
  return {...style,t:raw.t,x1:a[0],y1:a[1],x2:b[0],y2:b[1],h1:!!shape.startArrow,h2:!!shape.endArrow,...(raw.t==='elbow'?{v:raw.v===true}:{}),...(shape.control?{cx:shape.control[0],cy:shape.control[1]}:{})};
 });
 return {board:{shapes},notes:typeof value.notes==='string'?value.notes.slice(0,20000):''};
}
function cardOf(raw:unknown,sections:Section[]):Row|null{
 if(!isRecord(raw)||!text(raw.front,2000)||!text(raw.back,20000))return null;
 const type=raw.type??'term',data=isRecord(raw.data)?raw.data:null;
 const section=sections.find(s=>s.id===raw.secId),sub=section?.subs.find(s=>s.id===raw.subId);
 if(raw.secId&&!section||raw.subId&&!sub)return null;
 const base={front:raw.front,back:raw.back,...(section?{secId:section.id}:{}),...(sub?{subId:sub.id}:{})};
 if(type==='term'&&raw.data==null)return base;
 if(!data)return null;
 if(type==='list'&&Array.isArray(data.items)&&data.items.length>=2&&data.items.length<=100&&data.items.every(v=>text(v,3000)))return {...base,type,data:{items:data.items.slice(),ordered:data.ordered===true}};
 if(type==='timeline'&&Array.isArray(data.events)&&data.events.length>=2&&data.events.length<=100&&data.events.every(v=>isRecord(v)&&typeof v.when==='string'&&v.when.length<=100&&text(v.label,3000)))return {...base,type,data:{events:data.events.map(v=>({when:v.when,label:v.label}))}};
 if(type==='graph'){const graph=graphData(data);return graph?{...base,type,data:graph}:null;}
 if(type==='info'||type==='music-set-work'){
  const points=readInfoSections(data.sections);
  if(!points||points.length>100||points.some(s=>s.heading.length>300||s.points.length>100||s.points.some(p=>!text(p.text,3000)||p.subs.length>100||p.subs.some(v=>!text(v,3000)))))return null;
  if(type==='info')return {...base,type,data:{sections:points}};
  if(data.audioPath||!text(data.pieceTitle,200)||typeof data.composer!=='string'||data.composer.length>200)return null;
  return {...base,type,data:{musicKind:'set-work',pieceTitle:data.pieceTitle,composer:data.composer,sections:points}};
 }
 return null;
}
export function inspectCommunitySnapshot(raw:unknown):CommunityInspection|null{
 if(!isRecord(raw)||!Array.isArray(raw.cards)||!raw.cards.length||raw.cards.length>2000||JSON.stringify(raw).length>1_400_000)return null;
 const total=raw.cards.length;
 const preview=raw.cards.slice(0,30).flatMap(v=>isRecord(v)&&typeof v.front==='string'&&typeof v.back==='string'?[{front:v.front.slice(0,2000),back:v.back.slice(0,1000),type:typeof v.type==='string'?v.type.slice(0,60):'term'}]:[]);
 const sections=sectionsOf(raw.sections);
 if(!sections)return {total,preview,snapshot:null,reason:'Section data is unsupported or ambiguous. Use the original import editor.'};
 const cards=raw.cards.map(v=>cardOf(v,sections));
 if(cards.some(c=>c===null))return {total,preview,snapshot:null,reason:'This set contains unsupported cards, linked recordings or external assets. No cards will be silently omitted.'};
 return {total,preview,snapshot:{cards:cards as Row[],sections},reason:null};
}
/** A community copy is always a new independent private deck. All identifiers
 * are local; no owner IDs, sync signatures, study history or audio paths cross.
 */
export function importCommunityDeck(account:LegacyStudySnapshot,source:CommunityDeckSnapshot,title:string,subjectId:string,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!text(title,120)||!Number.isSafeInteger(now)||now<0||typeof subjectId!=='string')return {error:'Choose a title and subject.'};
 if(!Array.isArray(account.flashcardDecks)&&account.flashcardDecks!==undefined||account.flashcardDeckTombstones!==undefined&&!isRecord(account.flashcardDeckTombstones))return {error:'The flashcard library needs recovery.'};
 const subjects=Array.isArray(account.subjects)?account.subjects:[];
 if(subjectId&&subjects.filter(s=>isRecord(s)&&s.id===subjectId&&s.active!==false).length!==1)return {error:'Choose an active subject.'};
 const decks=Array.isArray(account.flashcardDecks)?account.flashcardDecks:[];
 if(decks.some(d=>isRecord(d)&&d.subjectId===subjectId&&typeof d.topic==='string'&&norm(d.topic)===norm(title)))return {error:'A deck with that name already exists in this subject.'};
 const verified=inspectCommunitySnapshot(source)?.snapshot;
 if(!verified)return {error:'The shared deck cannot be copied safely.'};
 const idMap=new Map<string,string>();
 const nextId=(id:string)=>{const value=crypto.randomUUID();idMap.set(id,value);return value;};
 const sections=verified.sections.map(s=>({id:nextId(s.id),name:s.name,subs:s.subs.map(sub=>({id:nextId(sub.id),name:sub.name}))}));
 const cards=verified.cards.map(c=>({...c,id:crypto.randomUUID(),...(typeof c.secId==='string'?{secId:idMap.get(c.secId)}:{}),...(typeof c.subId==='string'?{subId:idMap.get(c.subId)}:{})}));
 const deck={id:crypto.randomUUID(),topic:title.trim(),subjectId,isPrivate:true,keepOrder:true,sections,cards,createdAt:now,_syncUpdatedAt:now};
 return {snapshot:{...account,flashcardDecks:[...decks,deck]}};
}
export function publishableCommunityDecks(snapshot:LegacyStudySnapshot){
 const library=readLegacyFlashcardLibrary(snapshot);
 if(library.status!=='ready')return [];
 return library.decks.flatMap(deck=>{
  if(deck.status!=='identified'||deck.raw._flashcardCardsMissing||typeof deck.raw.topic!=='string'||!text(deck.raw.topic,120)||deck.cards.some(c=>c.status!=='identified')||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,deck.raw.id))return [];
  const checked=inspectCommunitySnapshot({cards:deck.cards.map(c=>c.raw),sections:deck.raw.sections});
  if(!checked?.snapshot)return [];
  return [{id:deck.raw.id,topic:deck.raw.topic,subjectId:typeof deck.raw.subjectId==='string'?deck.raw.subjectId:'',count:checked.total,snapshot:checked.snapshot,isPrivate:deck.raw.isPrivate===true}];
 });
}

export type PublishableDeck=ReturnType<typeof publishableCommunityDecks>[number];
export type PublicDeckDraft={deck:PublishableDeck;subject:string;author:string};
export function publicDeckDraft(account:LegacyStudySnapshot,deckId:string,author:string):PublicDeckDraft|null{
 if(!text(author,40))return null;
 const matches=publishableCommunityDecks(account).filter(d=>d.id===deckId);
 if(matches.length!==1||!matches[0]||!safeId(matches[0].id))return null;
 const deck=matches[0],subjects=Array.isArray(account.subjects)?account.subjects:[];
 const subject=deck.subjectId?subjects.filter(s=>isRecord(s)&&s.id===deck.subjectId&&s.active!==false):[];
 if(deck.subjectId&&(subject.length!==1||!isRecord(subject[0])||!text(subject[0].name,120)))return null;
 return {deck,subject:isRecord(subject[0])?String(subject[0].name):'General',author:author.trim()};
}
export function setDeckCommunityVisibility(account:LegacyStudySnapshot,deckId:string,isPrivate:boolean,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!Array.isArray(account.flashcardDecks)||typeof isPrivate!=='boolean'||!safeId(deckId)||!Number.isSafeInteger(now)||now<0)return {error:'Saved library needs review.'};
 const matches=account.flashcardDecks.filter(d=>isRecord(d)&&d.id===deckId),deck=matches.length===1&&isRecord(matches[0])?matches[0]:null;
 if(!deck||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||!deck.cards.length||isRecord(account.flashcardDeckTombstones)&&Object.hasOwn(account.flashcardDeckTombstones,deckId))return {error:'This deck needs recovery before changing visibility.'};
 if(!isPrivate&&!publicDeckDraft(account,deckId,'Student'))return {error:'This deck cannot be shared safely.'};
 const published=account.settings.communityPublishedIds;
 if(published!==undefined&&(!Array.isArray(published)||published.some(x=>typeof x!=='string')))return {error:'Saved sharing preferences need recovery.'};
 // Keep the published marker on privacy changes until the separate remote
 // removal is confirmed; older clients can still reconcile a failed removal.
 const {communitySig:discarded,...fields}=deck;void discarded;
 return {snapshot:{...account,flashcardDecks:account.flashcardDecks.map(d=>d===deck?{...fields,isPrivate,_syncUpdatedAt:deckSyncStamp(deck,now)}:d),...(!isPrivate?{settings:{...account.settings,communityPublishedIds:[...new Set([...(Array.isArray(published)?published:[]),deckId])]}}:{})}};
}

export type OwnDeckDiff={missing:number;localOnly:number;title:string;canRestore:boolean;reason?:string;missingPreview?:{front:string;back:string;type:string}[]};
type RestoreTarget={deckId:string;title:string;subject:string};
function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(isRecord(value))return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
 return value;
}
function contentKey(card:Row){return JSON.stringify([norm(String(card.front??'')),norm(String(card.back??'')),card.type??'term',canonical(card.data??null)]);}
function recoveryTarget(account:LegacyStudySnapshot,target:RestoreTarget,source:CommunityDeckSnapshot){
 if(!safeId(target.deckId)||!text(target.title,120)||!Array.isArray(account.flashcardDecks)||account.flashcardDeckTombstones!==undefined&&!isRecord(account.flashcardDeckTombstones))return {error:'Saved library needs review.'} as const;
 if(isRecord(account.flashcardDeckTombstones)&&Object.hasOwn(account.flashcardDeckTombstones,target.deckId))return {error:'This deck was deleted. Its original identity will not be restored automatically.'} as const;
 const matches=account.flashcardDecks.filter(row=>isRecord(row)&&row.id===target.deckId);
 if(matches.length>1)return {error:'Duplicate deck identities need recovery.'} as const;
 const local=matches.length&&isRecord(matches[0])?matches[0]:null;
 const verified=inspectCommunitySnapshot(source)?.snapshot;
 if(!verified)return {error:'The shared deck contains unsupported cards.'} as const;
 const subjects=Array.isArray(account.subjects)?account.subjects.filter(isRecord):[];
 const matching=subjects.filter(row=>typeof row.name==='string'&&norm(row.name)===norm(target.subject)&&row.active!==false&&safeId(row.id));
 const subjectId=local?local.subjectId:matching.length===1?matching[0]?.id:target.subject==='General'?'':undefined;
 if(typeof subjectId!=='string')return {error:'An unambiguous original subject is required.'} as const;
 if(!local&&account.flashcardDecks.some(row=>isRecord(row)&&row.subjectId===subjectId&&typeof row.topic==='string'&&norm(row.topic)===norm(target.title)))return {error:'A similarly named deck exists. Restore its contents manually to avoid merging the wrong identity.'} as const;
 if(local?._flashcardCardsMissing)return {error:'This deck has an incomplete-storage flag. Make an independent private copy or use account Recovery copies to recover the full original record.'} as const;
 if(local&&(!Array.isArray(local.cards)||local.cards.some(row=>!isRecord(row)||!safeId(row.id))||new Set(local.cards.map(row=>row.id)).size!==local.cards.length))return {error:'The local card records need recovery before merging.'} as const;
 // Sanitise for comparison only, not for writing back existing cards.
 const sections=sectionsOf(local?.sections);
 if(!sections)return {error:'Saved section identities need recovery.'} as const;
 const localCards=local&&Array.isArray(local.cards)?local.cards as Row[]:[];
 const localKeys=new Set(localCards.flatMap(card=>{const parsed=cardOf(card,sections);return parsed?[contentKey(parsed)]:[];}));
 const sharedKeys=new Set(verified.cards.map(contentKey));
 const missing=[...new Map(verified.cards.filter(card=>!localKeys.has(contentKey(card))).map(card=>[contentKey(card),card])).values()];
 const localOnly=localCards.filter(card=>{const parsed=cardOf(card,sections);return !parsed||!sharedKeys.has(contentKey(parsed));}).length;
 return {local,subjectId,verified,sections,localCards,missing,localOnly} as const;
}
export function compareOwnCommunityDeck(account:LegacyStudySnapshot,target:RestoreTarget,source:CommunityDeckSnapshot):OwnDeckDiff{
 const result=recoveryTarget(account,target,source);
 if('error' in result)return {missing:0,localOnly:0,title:target.title,canRestore:false,reason:result.error};
 return {missing:result.missing.length,localOnly:result.localOnly,title:String(result.local?.topic??target.title),canRestore:result.missing.length>0,...(result.missing.length?{missingPreview:result.missing.slice(0,20).map(card=>({front:String(card.front),back:String(card.back).slice(0,1000),type:String(card.type??'term')}))}:{})};
}
/** Add missing cards only. Preserve original IDs, card order, local-only material,
 * history and visibility. Do not write to the public directory in this action. */
export function restoreOwnCommunityDeck(account:LegacyStudySnapshot,target:RestoreTarget,source:CommunityDeckSnapshot,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const r=recoveryTarget(account,target,source);
 if('error' in r)return {error:r.error};
 if(!r.missing.length)return {error:'No missing cards need restoring.'};
 const sections:Row[]=Array.isArray(r.local?.sections)?r.local.sections.slice():[];
 const sectionIds=new Map<string,string>(),subIds=new Map<string,string>();
 for(const incoming of r.verified.sections){
  if(!r.missing.some(card=>card.secId===incoming.id))continue;
  const matches=sections.filter(row=>typeof row.name==='string'&&norm(row.name)===norm(incoming.name));
  if(matches.length>1)return {error:'Ambiguous local section names need review.'};
  const prior=matches[0],id=typeof prior?.id==='string'?prior.id:crypto.randomUUID();
  const subs:Row[]=Array.isArray(prior?.subs)?prior.subs.slice():[];
  for(const sub of incoming.subs){
   if(!r.missing.some(card=>card.secId===incoming.id&&card.subId===sub.id))continue;
   const matches=subs.filter(row=>typeof row.name==='string'&&norm(row.name)===norm(sub.name));
   if(matches.length>1)return {error:'Ambiguous local subsection names need review.'};
   const existing=matches[0],sid=typeof existing?.id==='string'?existing.id:crypto.randomUUID();
   if(!existing)subs.push({id:sid,name:sub.name});subIds.set(incoming.id+'|'+sub.id,sid);
  }
  const next={...prior,id,name:prior?.name??incoming.name,subs};
  if(prior)sections[sections.indexOf(prior)]=next;else sections.push(next);
  sectionIds.set(incoming.id,id);
 }
 const seen=new Set<string>(),additions:Row[]=[];
 for(const raw of r.missing){
  const key=contentKey(raw);if(seen.has(key))continue;seen.add(key);
  const {secId,subId,...card}=raw;
  additions.push({...card,id:crypto.randomUUID(),...(typeof secId==='string'?{secId:sectionIds.get(secId)}:{}),...(typeof secId==='string'&&typeof subId==='string'?{subId:subIds.get(secId+'|'+subId)}:{})});
 }
 const previous=r.local??{id:target.deckId,subjectId:r.subjectId,topic:target.title,isPrivate:true,keepOrder:true,createdAt:now};
 const next={...previous,sections,cards:[...r.localCards,...additions],_syncUpdatedAt:deckSyncStamp(previous,now)};
 const decks=account.flashcardDecks as unknown[];
 return {snapshot:{...account,flashcardDecks:r.local?decks.map(row=>row===r.local?next:row):[...decks,next]}};
}
