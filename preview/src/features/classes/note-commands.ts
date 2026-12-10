import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

import { applyLegacyBlockChange,type LegacyBlockChange } from './notebook-blocks.ts';
import { changeNotebookType,type NotebookType } from './notebook-type.ts';
import { editableNoteHtml } from './rich-note.ts';
import { appendNoteDrawing,legacyCanvasPending,canEditNotebookDrawing,reviseNoteDrawing,recoverNoteCanvas,type BoardRevision } from './note-board.ts';
import { type BoardAddition } from '../flashcards/legacy-board.ts';

type NoteIdentity={subjectId:string};
export type NoteCommand=NoteIdentity&(
 {kind:'add-section';name:string}|
 {kind:'rename-section';id:string;name:string;expectedName?:string}|
 {kind:'remove-section';id:string;expectedName:string;targetId:string;confirmed:true}|
 {kind:'remove-note';id:string;expectedTitle:string;expectedSectionId:string;expectedUpdatedAt:number|null;confirmed:true}|
 {kind:'add-note';sectionId:string;title:string;text:string}|
 {kind:'add-board';sectionId:string;title:string;noteType:'whiteboard'|'maths'}|
 {kind:'append-board';id:string;expectedCount:number;expectedBoard?:unknown;expectedBlocks?:unknown;additions:BoardAddition[]}|
 {kind:'revise-board';id:string;expectedBoard:unknown;expectedBlocks?:unknown;actions:BoardRevision[]}|
 {kind:'maths-grid';id:string;gridSize:18|28|40;expectedGridSize?:number}|
 {kind:'recover-canvas';id:string;expectedBoard:unknown;expectedUpdatedAt:number|null;confirmed:true}|
 {kind:'edit-legacy-block';id:string;expectedBlocks:unknown;change:LegacyBlockChange}|
 {kind:'change-type';id:string;target:NotebookType;expectedType:NotebookType;expectedUpdatedAt:number;expectedNote?:unknown;confirmed:true}|
 {kind:'organise-note';id:string;sectionId:string;title:string;expectedTitle?:string;expectedSectionId?:string}|
 {kind:'edit-text';id:string;text:string;expectedHtml?:string}|
 {kind:'edit-rich';id:string;html:string;expectedHtml:string}|
 {kind:'page-layout';id:string;pageStyle:'blank'|'lined';marginEnabled:boolean;expectedPageStyle?:'blank'|'lined';expectedMarginEnabled?:boolean}|
 {kind:'edit-margin';id:string;html:string;expectedHtml:string}
);
type Result={snapshot:LegacyStudySnapshot}|{error:string};
const label=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const validText=(v:unknown):v is string=>typeof v==='string'&&v.length<=100000&&!Array.from(v).some(c=>{const code=c.charCodeAt(0);return code===127||(code<32&&code!==9&&code!==10&&code!==13);});
const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function plainNoteHtml(text:string){
 return text===''?'':text.replace(/\r\n?/g,'\n').split('\n').map(line=>'<p>'+(line?escape(line):'<br>')+'</p>').join('');
}
/** Only enable text editing when the original document can round-trip exactly.
 * Rich documents, maths pages and whiteboards must not be flattened. */
export function plainNoteText(html:unknown):string|null{
 if(html==='')return '';
 if(typeof html!=='string'||html.length>600000)return null;
 const matches=[...html.matchAll(/<p>([^<>]*|<br>)<\/p>/g)];
 if(matches.map(m=>m[0]).join('')!==html)return null;
 const text=matches.map(m=>m[1]==='<br>'?'':(m[1]??'').replace(/&(amp|lt|gt|quot|#39);/g,(_,key:string)=>({'amp':'&','lt':'<','gt':'>','quot':'"','#39':"'"}[key]??''))).join('\n');
 return validText(text)&&plainNoteHtml(text)===html?text:null;
}
export function applyNoteCommand(snapshot:LegacyStudySnapshot,command:NoteCommand,now=Date.now()):Result{
 const unique=(rows:unknown[],id:string)=>{
  const matches=rows.filter(row=>isRecord(row)&&row.id===id);
  return matches.length===1&&isRecord(matches[0])?matches[0]:null;
 };
 const subject=unique(Array.isArray(snapshot.subjects)?snapshot.subjects:[],command.subjectId);
 if(!subject||subject.active===false||!Number.isSafeInteger(now)||now<0)return {error:'Choose an available subject.'};
 if((snapshot.subjectNoteSections!==undefined&&!Array.isArray(snapshot.subjectNoteSections))||(snapshot.subjectNotes!==undefined&&!Array.isArray(snapshot.subjectNotes)))return {error:'The notebook needs recovery before editing.'};
 const sections:unknown[]=Array.isArray(snapshot.subjectNoteSections)?snapshot.subjectNoteSections:[];
 const notes:unknown[]=Array.isArray(snapshot.subjectNotes)?snapshot.subjectNotes:[];
 const ownSection=(id:string)=>{const section=unique(sections,id);return section?.subjectId===command.subjectId?section:null;};
 if(command.kind==='add-section'||command.kind==='rename-section'){
  if(!label(command.name,70))return {error:'Enter a section name of up to 70 characters.'};
  const old=command.kind==='rename-section'?ownSection(command.id):null;
  if(command.kind==='rename-section'&&(!old||command.expectedName!==undefined&&old.name!==command.expectedName))return {error:'Section unavailable or ambiguous.'};
  const order=sections.reduce<number>((max,row)=>isRecord(row)&&row.subjectId===command.subjectId&&typeof row.order==='number'&&Number.isFinite(row.order)?Math.max(max,row.order):max,-1)+1;
  const entry=old?{...old,name:command.name.trim()}:{id:crypto.randomUUID(),subjectId:command.subjectId,name:command.name.trim(),order,createdAt:now};
  return {snapshot:{...snapshot,subjectNoteSections:old?sections.map(row=>row===old?entry:row):[...sections,entry]}};
 }
 if(command.kind==='remove-section'){
  const old=ownSection(command.id),target=ownSection(command.targetId);
  if(command.confirmed!==true||!old||!target||old===target||old.name!==command.expectedName)return {error:'Section changed or a destination is unavailable.'};
  const moved=notes.filter(row=>isRecord(row)&&row.sectionId===command.id);
  if(moved.some(row=>!isRecord(row)||row.subjectId!==command.subjectId||typeof row.id!=='string'||unique(notes,row.id)!==row))return {error:'The section contains ambiguous records. Recover them before moving.'};
  return {snapshot:{...snapshot,subjectNoteSections:sections.filter(row=>row!==old),subjectNotes:notes.map(row=>isRecord(row)&&row.sectionId===command.id?{...row,sectionId:command.targetId,updatedAt:now}:row)}};
 }
 if(command.kind==='remove-note'){
  const old=unique(notes,command.id);
  if(command.confirmed!==true||!old||old.subjectId!==command.subjectId||old.title!==command.expectedTitle||old.sectionId!==command.expectedSectionId||(old.updatedAt??null)!==command.expectedUpdatedAt)return {error:'The note changed. Review it before deleting.'};
  return {snapshot:{...snapshot,subjectNotes:notes.filter(row=>row!==old)}};
 }
 if(command.kind==='add-note'){
  if(!label(command.title,120)||!validText(command.text)||!ownSection(command.sectionId))return {error:'Enter a title, valid text and an available section.'};
  const entry={id:crypto.randomUUID(),subjectId:command.subjectId,sectionId:command.sectionId,title:command.title.trim(),type:'document',html:plainNoteHtml(command.text),marginHtml:'',pageStyle:'blank',marginEnabled:false,board:{shapes:[]},blocks:[],ink:[],gridSize:28,createdAt:now,updatedAt:now};
  return {snapshot:{...snapshot,subjectNotes:[...notes,entry]}};
 }
 if(command.kind==='add-board'){
  if(!label(command.title,120)||!ownSection(command.sectionId)||!['whiteboard','maths'].includes(command.noteType))return {error:'Choose a title, section and board type.'};
  const entry={id:crypto.randomUUID(),subjectId:command.subjectId,sectionId:command.sectionId,title:command.title.trim(),type:command.noteType,html:'',marginHtml:'',pageStyle:'blank',marginEnabled:false,board:{shapes:[],canvasWidth:2200,canvasHeight:command.noteType==='maths'?1600:1450},blocks:[],ink:[],gridSize:28,canvasVersion:2,createdAt:now,updatedAt:now};
  return {snapshot:{...snapshot,subjectNotes:[...notes,entry]}};
 }
 if(!['append-board','revise-board','maths-grid','recover-canvas','edit-legacy-block','change-type','organise-note','edit-text','edit-rich','page-layout','edit-margin'].includes(command.kind))return {error:'Unsupported notebook action.'};
 const old=unique(notes,command.id);
 if(!old||old.subjectId!==command.subjectId)return {error:'Note unavailable or ambiguous.'};
 let patch:Record<string,unknown>;
 if(command.kind==='organise-note'){
  if(!label(command.title,120)||!ownSection(command.sectionId)||command.expectedTitle!==undefined&&(typeof old.title==='string'&&old.title||'Untitled note')!==command.expectedTitle||command.expectedSectionId!==undefined&&(old.sectionId??'')!==command.expectedSectionId)return {error:'The title or section changed, or the destination is unavailable.'};
  patch={title:command.title.trim(),sectionId:command.sectionId};
 }else if(command.kind==='append-board'){
  if(!canEditNotebookDrawing(old)||legacyCanvasPending(old)&&(!Object.hasOwn(command,'expectedBlocks')||JSON.stringify(old.blocks)!==JSON.stringify(command.expectedBlocks)))return {error:'The drawing or its original rich layer changed or needs recovery.'};
  if(command.expectedBoard!==undefined&&JSON.stringify(old.board)!==JSON.stringify(command.expectedBoard))return {error:'The drawing changed. Review it before adding elements.'};
  const next=appendNoteDrawing(old.board,command.additions,command.expectedCount);
  if(!next)return {error:'The drawing changed or an addition is invalid.'};
  patch={board:next};
 }else if(command.kind==='revise-board'){
  if(!canEditNotebookDrawing(old)||legacyCanvasPending(old)&&(!Object.hasOwn(command,'expectedBlocks')||JSON.stringify(old.blocks)!==JSON.stringify(command.expectedBlocks))||JSON.stringify(old.board)!==JSON.stringify(command.expectedBoard))return {error:'The drawing changed or needs recovery before editing.'};
  const next=reviseNoteDrawing(old.board,command.actions);
  if(!next)return {error:'The selected drawing element changed or the edit is invalid.'};
  patch={board:next};
 }else if(command.kind==='recover-canvas'){
  if(command.confirmed!==true||JSON.stringify(old.board)!==JSON.stringify(command.expectedBoard)||(old.updatedAt??null)!==command.expectedUpdatedAt)return {error:'The drawing changed. Review it before recovery.'};
  const recovered=recoverNoteCanvas(old,plainNoteText);
  if(!recovered)return {error:'The drawing contains ambiguous or unsupported legacy content. Nothing was changed.'};
  patch=recovered;
 }else if(command.kind==='edit-legacy-block'){
  const blocks=applyLegacyBlockChange(old,command.expectedBlocks,command.change);
  if(!blocks)return {error:'The original block changed, has already been imported, or cannot be edited safely.'};
  patch={blocks};
 }else if(command.kind==='change-type'){
  const changed=command.confirmed===true&&(command.expectedNote===undefined||JSON.stringify(old)===JSON.stringify(command.expectedNote))?changeNotebookType(old,command.target,command.expectedType,command.expectedUpdatedAt,crypto.randomUUID()):null;
  if(!changed)return {error:'The note changed or its existing content cannot be converted without loss.'};
  patch=changed;
 }else if(command.kind==='maths-grid'){
  if(old.type!=='maths'||![18,28,40].includes(command.gridSize)||command.expectedGridSize!==undefined&&(typeof old.gridSize==='number'&&Number.isFinite(old.gridSize)?old.gridSize:28)!==command.expectedGridSize)return {error:'Choose a valid maths grid.'};
  patch={gridSize:command.gridSize};
 }else if(command.kind==='edit-text'){
  if(old.type!=='document'||plainNoteText(old.html)===null||!validText(command.text)||command.expectedHtml!==undefined&&old.html!==command.expectedHtml)return {error:'This content requires the original rich editor.'};
  patch={html:plainNoteHtml(command.text)};
 }else if(command.kind==='edit-rich'){
  if(old.type!=='document'||old.html!==command.expectedHtml||!editableNoteHtml(old.html)||!editableNoteHtml(command.html))return {error:'The document changed or contains formatting that requires the original editor.'};
  patch={html:command.html};
 }else if(command.kind==='edit-margin'){
  const prior=old.marginHtml??'';
  if(old.type!=='document'||prior!==command.expectedHtml||!editableNoteHtml(prior)||!editableNoteHtml(command.html))return {error:'The margin changed or contains unsupported formatting.'};
  patch={marginHtml:command.html};
 }else if(command.kind==='page-layout'){
  if(old.type!=='document'||!['blank','lined'].includes(command.pageStyle)||typeof command.marginEnabled!=='boolean'||command.expectedPageStyle!==undefined&&(old.pageStyle==='lined'?'lined':'blank')!==command.expectedPageStyle||command.expectedMarginEnabled!==undefined&&(old.marginEnabled===true)!==command.expectedMarginEnabled)return {error:'Choose a valid document layout.'};
  patch={pageStyle:command.pageStyle,marginEnabled:command.marginEnabled};
 }else return {error:'Unsupported notebook action.'};
 return {snapshot:{...snapshot,subjectNotes:notes.map(row=>row===old?{...old,...patch,updatedAt:now}:row)}};
}
