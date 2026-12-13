import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {validateSectionDependencies,type SectionDependency} from './section-dependencies.ts';
import {curriculumCardSignature} from '../classes/course-progress.ts';
import {decodeOutlineTemplate,outlineIdentity,learningTopicKey,validLearningTopicTags,type OutlineTemplate} from './book-catalogue.ts';

export type CoverageStatus='unseen'|'in-progress'|'covered';
export type ChapterSection={id:string;title:string;status:CoverageStatus;topicTags?:string[]};
export type ClassChapter={id:string;subjectId:string;book:string;edition:string;title:string;sections:ChapterSection[]};
export type CoverageDeckLink={deckId:string;chapterId:string;sectionIds:string[];stamp:string};
export type ClassCoverage={version:1;chapters:ClassChapter[];links:CoverageDeckLink[];dependencies?:SectionDependency[]};
export type ClassCoverageCommand=
 | {kind:'import-learning-outline';subjectId:string;template:OutlineTemplate;reviewed:boolean}
 | {kind:'add-learning-chapter';subjectId:string;book:string;edition:string;title:string;sections:string[]}
 | {kind:'set-learning-section';chapterId:string;sectionId:string;status:CoverageStatus}
 | {kind:'set-learning-topic-tags';chapterId:string;sectionId:string;tags:string[];reviewed:boolean}
 | {kind:'set-learning-frontier';chapterId:string;sectionId:string;complete:boolean}
 | {kind:'split-learning-section';chapterId:string;sectionId:string;sections:string[]}
 | {kind:'link-learning-deck';deckId:string;chapterId:string;sectionIds:string[];expectedStamp?:string}
 | {kind:'unlink-learning-deck';deckId:string}
 | {kind:'set-section-dependency';before:string;after:string;reviewed:boolean;remove?:boolean};

const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
const label=(v:unknown,max=200):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
export {learningTopicKey};
function validTags(value:unknown):value is string[]{return validLearningTopicTags(value);}
const status=(v:unknown):v is CoverageStatus=>v==='unseen'||v==='in-progress'||v==='covered';
const empty=():ClassCoverage=>({version:1,chapters:[],links:[]});
function decode(value:unknown):ClassCoverage|null{
 if(value===undefined)return empty();
 if(!isRecord(value)||value.version!==1||!Array.isArray(value.chapters)||value.chapters.length>250||!Array.isArray(value.links)||value.links.length>3000)return null;
 const chapters:ClassChapter[]=[],chapterIds=new Set<string>(),sectionIds=new Set<string>();
 for(const c of value.chapters){
  if(!isRecord(c)||!id(c.id)||chapterIds.has(c.id)||!id(c.subjectId)||!label(c.book)||typeof c.edition!=='string'||c.edition.length>100||!label(c.title)||!Array.isArray(c.sections)||!c.sections.length||c.sections.length>80)return null;
  chapterIds.add(c.id);
  const sections:ChapterSection[]=[];
  for(const s of c.sections){
   if(!isRecord(s)||!id(s.id)||sectionIds.has(s.id)||!label(s.title)||!status(s.status)||s.topicTags!==undefined&&!validTags(s.topicTags))return null;
   sectionIds.add(s.id);sections.push({id:s.id,title:s.title,status:s.status,...(s.topicTags?.length?{topicTags:[...s.topicTags]}:{})});
  }
  chapters.push({id:c.id,subjectId:c.subjectId,book:c.book,edition:c.edition,title:c.title,sections});
 }
 const byId=new Map(chapters.map(c=>[c.id,c])),seen=new Set<string>(),links:CoverageDeckLink[]=[];
 for(const l of value.links){
  if(!isRecord(l)||!id(l.deckId)||seen.has(l.deckId)||!id(l.chapterId)||typeof l.stamp!=='string'||!/^dc1-[0-9a-f]{16}$/.test(l.stamp)||!Array.isArray(l.sectionIds)||!l.sectionIds.length||!l.sectionIds.every(id)||new Set(l.sectionIds).size!==l.sectionIds.length)return null;
  const c=byId.get(l.chapterId);
  if(!c||l.sectionIds.some(s=>!c.sections.some(section=>section.id===s)))return null;
  seen.add(l.deckId);links.push({deckId:l.deckId,chapterId:l.chapterId,sectionIds:[...l.sectionIds],stamp:l.stamp});
 }
 const dependencies=value.dependencies===undefined?undefined:validateSectionDependencies(value.dependencies,chapters);
 if(dependencies===null)return null;
 return {version:1,chapters,links,...(dependencies?.length?{dependencies}:{})};
}
export function readClassCoverage(snapshot:LegacyStudySnapshot):ClassCoverage|null{
 return decode(snapshot.settings.learningCoverageV1);
}
export function coverageAllowsDeck(coverage:ClassCoverage|null|undefined,subjectId:string|null,deckId:string,stamp?:string|null){
 if(coverage===null)return false;
 if(!coverage||!subjectId||!coverage.chapters.some(c=>c.subjectId===subjectId))return true;
 const link=coverage.links.find(l=>l.deckId===deckId);
 const chapter=link&&coverage.chapters.find(c=>c.id===link.chapterId&&c.subjectId===subjectId);
 return !!chapter&&!!link&&!!stamp&&stamp===link.stamp&&link.sectionIds.every(id=>chapter.sections.some(s=>s.id===id&&s.status==='covered'));
}
export function deckCoverageStamp(deck:unknown):string|null{
 if(!isRecord(deck)||!id(deck.id)||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||!deck.cards.length||deck.cards.length>3000)return null;
 const ids=new Set<string>(),parts:string[]=[];
 for(const c of deck.cards){if(!isRecord(c)||!id(c.id)||ids.has(c.id))return null;ids.add(c.id);parts.push(JSON.stringify([c.id,curriculumCardSignature(deck,c)]));}
 let hash=0xcbf29ce484222325n;const input=JSON.stringify([deck.id,deck.subjectId,parts.sort()]);
 for(let i=0;i<input.length;i++)hash=BigInt.asUintN(64,(hash^BigInt(input.charCodeAt(i)))*0x100000001b3n);
 return 'dc1-'+hash.toString(16).padStart(16,'0');
}
/** Persist only student-entered metadata and explicit progress. Never infer that
 * finishing a page, opening a book or selecting a chapter teaches every section. */
export function applyClassCoverage(snapshot:LegacyStudySnapshot,command:ClassCoverageCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 const coverage=readClassCoverage(snapshot);
 if(!coverage)return {error:'Saved chapter progress needs recovery.'};
 const active=(subjectId:string)=>Array.isArray(snapshot.subjects)&&snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId).length===1&&snapshot.subjects.some(s=>isRecord(s)&&s.id===subjectId&&s.active!==false);
 let next=coverage;
 if(command.kind==='import-learning-outline'){
  const template=decodeOutlineTemplate(command.template);
  if(!active(command.subjectId)||!template||command.reviewed!==true)return {error:'Choose an active subject and review the edition and outline before importing.'};
  const known=new Set(coverage.chapters.map(c=>outlineIdentity(c.subjectId,c.book,c.edition,c.title)));
  const additions:ClassChapter[]=template.chapters.filter(c=>!known.has(outlineIdentity(command.subjectId,template.book,template.edition,c.title))).map(c=>({id:crypto.randomUUID(),subjectId:command.subjectId,book:template.book,edition:template.edition,title:c.title,sections:c.sections.map(title=>{const tags=c.topicLabels?.find(m=>m.section===title)?.tags;return {id:crypto.randomUUID(),title,status:'unseen' as const,...(tags?.length?{topicTags:[...tags]}:{})};})}));
  if(!additions.length)return {error:'Every chapter in this edition is already recorded.'};
  // Existing chapters, progress, IDs and question/deck bindings stay intact.
  next={...coverage,chapters:[...coverage.chapters,...additions]};
 }else if(command.kind==='add-learning-chapter'){
  if(!active(command.subjectId)||!label(command.book)||typeof command.edition!=='string'||command.edition.length>100||!label(command.title)||!Array.isArray(command.sections)||!command.sections.length||command.sections.length>80||!command.sections.every(s=>label(s))||new Set(command.sections.map(s=>s.trim().toLowerCase())).size!==command.sections.length)return {error:'Choose a subject and enter a book, chapter and distinct section headings.'};
  const chapter={id:crypto.randomUUID(),subjectId:command.subjectId,book:command.book.trim(),edition:command.edition.trim(),title:command.title.trim(),sections:command.sections.map(title=>({id:crypto.randomUUID(),title:title.trim(),status:'unseen' as const}))};
  next={...coverage,chapters:[...coverage.chapters,chapter]};
 }else if(command.kind==='set-learning-section'){
  const c=coverage.chapters.find(c=>c.id===command.chapterId);
  if(!c||!active(c.subjectId)||!status(command.status)||!c.sections.some(s=>s.id===command.sectionId))return {error:'Choose an existing section and its actual class progress.'};
  next={...coverage,chapters:coverage.chapters.map(chapter=>chapter.id===c.id?{...chapter,sections:chapter.sections.map(s=>s.id===command.sectionId?{...s,status:command.status}:s)}:chapter)};
 }else if(command.kind==='set-learning-topic-tags'){
  const c=coverage.chapters.find(c=>c.id===command.chapterId);
  if(!c||!active(c.subjectId)||!c.sections.some(s=>s.id===command.sectionId)||command.reviewed!==true||!validTags(command.tags))return {error:'Review up to twenty distinct topic labels for the exact section.'};
  next={...coverage,chapters:coverage.chapters.map(chapter=>chapter.id===c.id?{...chapter,sections:chapter.sections.map(s=>s.id===command.sectionId?{...s,topicTags:command.tags.map(tag=>tag.trim())}:s)}:chapter)};
 }else if(command.kind==='set-learning-frontier'){
  const c=coverage.chapters.find(c=>c.id===command.chapterId);
  const position=c?.sections.findIndex(s=>s.id===command.sectionId)??-1;
  if(!c||!active(c.subjectId)||position<0||typeof command.complete!=='boolean')return {error:'Choose the last completed or current section.'};
  next={...coverage,chapters:coverage.chapters.map(chapter=>chapter.id===c.id?{...chapter,sections:chapter.sections.map((s,i)=>({...s,status:i<position||i===position&&command.complete?'covered':i===position?'in-progress':'unseen'}))}:chapter)};
 }else if(command.kind==='split-learning-section'){
  const c=coverage.chapters.find(c=>c.id===command.chapterId);
  if(!c||!active(c.subjectId)||!c.sections.some(s=>s.id===command.sectionId)||!Array.isArray(command.sections)||command.sections.length<2||command.sections.length>30||!command.sections.every(s=>label(s))||new Set(command.sections.map(s=>s.trim().toLowerCase())).size!==command.sections.length)return {error:'Enter at least two distinct smaller section headings.'};
  const sections=command.sections.map(title=>({id:crypto.randomUUID(),title:title.trim(),status:'unseen' as const}));
  // Do not assume a finer-grained section has been taught. Prior reviewed
  // question references become ineligible; deck confirmations are withdrawn.
  next={...coverage,chapters:coverage.chapters.map(chapter=>chapter.id===c.id?{...chapter,sections:chapter.sections.flatMap(s=>s.id===command.sectionId?sections:[s])}:chapter),links:coverage.links.filter(l=>!l.sectionIds.includes(command.sectionId)),...(coverage.dependencies?{dependencies:coverage.dependencies.filter(e=>e.before!==command.sectionId&&e.after!==command.sectionId)}:{})};
 }else if(command.kind==='set-section-dependency'){
  const owner=coverage.chapters.find(c=>c.sections.some(s=>s.id===command.before));
  const edges=coverage.dependencies??[],matches=(e:SectionDependency)=>e.before===command.before&&e.after===command.after;
  if(!owner||!active(owner.subjectId)||command.reviewed!==true||typeof command.remove!=='undefined'&&typeof command.remove!=='boolean'||(command.remove?!edges.some(matches):edges.some(matches)))return {error:'Review a new prerequisite relationship or remove an existing one.'};
  const dependencies=validateSectionDependencies(command.remove?edges.filter(e=>!matches(e)):[...edges,{before:command.before,after:command.after}],coverage.chapters);
  if(!dependencies)return {error:'Choose two different sections in the same subject without creating a cycle.'};
  next={...coverage,dependencies};
 }else if(command.kind==='link-learning-deck'){
  const c=coverage.chapters.find(c=>c.id===command.chapterId);
  const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===command.deckId):[];
  if(!c||!active(c.subjectId)||decks.length!==1||!isRecord(decks[0])||decks[0].subjectId!==c.subjectId||!Array.isArray(command.sectionIds)||!command.sectionIds.length||new Set(command.sectionIds).size!==command.sectionIds.length||command.sectionIds.some(id=>!c.sections.some(s=>s.id===id)))return {error:'Choose a deck in this subject and the exact sections its contents cover.'};
  const stamp=deckCoverageStamp(decks[0]);
  if(!stamp)return {error:'Deck content is unavailable or needs recovery.'};
  if(command.expectedStamp!==undefined&&command.expectedStamp!==stamp)return {error:'This deck changed after you reviewed it. Check its current contents and scope again.'};
  next={...coverage,links:[...coverage.links.filter(l=>l.deckId!==command.deckId),{deckId:command.deckId,chapterId:c.id,sectionIds:[...command.sectionIds],stamp}]};
 }else if(command.kind==='unlink-learning-deck'){
  if(!coverage.links.some(l=>l.deckId===command.deckId))return {error:'This deck link is unavailable.'};
  next={...coverage,links:coverage.links.filter(l=>l.deckId!==command.deckId)};
 }else return {error:'Unknown class progress action.'};
 const verified=decode(next);
 if(!verified)return {error:'Chapter progress exceeds supported limits.'};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,learningCoverageV1:verified}}};
}

/** Recheck the latest account snapshot before any embedded review mutation. */
export function embeddedDeckAllowed(snapshot:LegacyStudySnapshot,deckId:string,subjectId:string){
 const rows=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===deckId):[];
 const deck=rows.length===1&&isRecord(rows[0])?rows[0]:null;
 const stamp=deckCoverageStamp(deck);
 return !!deck&&deck.subjectId===subjectId&&!!stamp&&coverageAllowsDeck(readClassCoverage(snapshot),subjectId,deckId,stamp);
}


/** Exact title/label matches only, useful for pre-filling a reviewed scope.
 * A title never confirms what is actually on every card, nor its coverage.
 * Reject ambiguity across all chapters of this subject, not just covered ones. */
export function suggestDeckSection(coverage:ClassCoverage|null|undefined,subjectId:string,topic:string){
 const key=learningTopicKey(topic);if(!key)return null;
 const matches=(coverage?.chapters??[]).filter(c=>c.subjectId===subjectId).flatMap(chapter=>chapter.sections.filter(s=>[s.title,...(s.topicTags??[])].some(label=>learningTopicKey(label)===key)).map(section=>({chapterId:chapter.id,sectionId:section.id,chapterTitle:chapter.title,sectionTitle:section.title,status:section.status})));
 return matches.length===1?matches[0]!:null;
}
