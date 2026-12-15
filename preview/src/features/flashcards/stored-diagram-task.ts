import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readStudyDecks,type StudyDeck } from './backup-decks.ts';
import { readLegacyBoard } from './legacy-board.ts';
import { type StoredQuestion } from './stored-study-question.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { scoreList } from './card-test-scoring.ts';

type Board=Readonly<Record<string,unknown>>&{shapes:unknown[]};
type Target={shapeId:string;label:string};
export type DiagramTask=
 | {kind:'identify'|'describe';model:Board;preview:Board;answer:string}
 | {kind:'labels';model:Board;preview:Board;targets:Target[];answer:string}
 | {kind:'draw'|'complete';model:Board;preview:Board;answer:string;requireDescription:boolean};

const validId=(value:unknown):value is string=>typeof value==='string'&&!!value.trim();
export function readDiagramTask(snapshot:LegacyStudySnapshot,question:StoredQuestion,cards?:ReadonlyMap<string,StudyDeck['cards'][number]>):DiagramTask|null{
 const type=question.type;
 if(typeof type!=='string'||!['diagram_identify','diagram_describe','diagram_label','diagram_draw','diagram_complete'].includes(type)||typeof question.answer!=='string'||!question.answer.trim()||!Array.isArray(question.sourceRefs)||!question.sourceRefs.length)return null;
 const library=cards?null:readStudyDecks(snapshot);
 if(library&&library.status!=='ready')return null;
 const boards:Board[]=[];
 for(const ref of question.sourceRefs){
  if(!isRecord(ref)||!validId(ref.deckId)||!validId(ref.cardId))return null;
  const card=cards?cards.get(JSON.stringify([ref.deckId,ref.cardId])):library?.status==='ready'?library.decks.find(deck=>deck.id===ref.deckId)?.cards.find(card=>card.id===ref.cardId):undefined;
  if(!card)return null;
  if(card.answer.kind==='graph'){
   const board=card.answer.board;
   if(!isRecord(board)||!Array.isArray(board.shapes)||!board.shapes.length||board.shapes.length>1000)return null;
   const parsed=readLegacyBoard(board);
   if(!parsed||parsed.skipped)return null;
   boards.push(board as Board);
  }
 }
 if(boards.length!==1)return null;
 const model=boards[0]!,task=isRecord(question.taskData)?question.taskData:{};
 const shapes=new Map<string,Readonly<Record<string,unknown>>>();
 for(const shape of model.shapes){
  if(!isRecord(shape)||!validId(shape.id)||shapes.has(shape.id))return null;
  shapes.set(shape.id,shape);
 }
 const answer=question.answer;
 if(type==='diagram_identify'||type==='diagram_describe')return {kind:type==='diagram_identify'?'identify':'describe',model,preview:model,answer};
 if(type==='diagram_draw')return {kind:'draw',model,preview:{shapes:[]},answer,requireDescription:task.requireDescription===true};
 if(type==='diagram_complete'){
  if(!Array.isArray(task.removeShapeIds)||task.removeShapeIds.length<1||task.removeShapeIds.length>3||new Set(task.removeShapeIds).size!==task.removeShapeIds.length||!task.removeShapeIds.every(id=>validId(id)&&shapes.has(id)&&!['image','text'].includes(String(shapes.get(id)?.t))))return null;
  const remove=new Set(task.removeShapeIds);
  const preview={...model,shapes:model.shapes.filter(shape=>isRecord(shape)&&!remove.has(shape.id))};
  if(!preview.shapes.length)return null;
  return {kind:'complete',model,preview,answer,requireDescription:task.requireDescription===true};
 }
 if(!Array.isArray(task.labelTargets)||task.labelTargets.length<2||task.labelTargets.length>6)return null;
 const targets:Target[]=[];
 for(const item of task.labelTargets){
  if(!isRecord(item)||!validId(item.shapeId)||!validId(item.label)||item.label.length>500||targets.some(t=>t.shapeId===item.shapeId))return null;
  const shape=shapes.get(item.shapeId);
  if(!shape||typeof shape.text!=='string'||shape.text.trim()!==item.label.trim()||shape.t==='image')return null;
  targets.push({shapeId:item.shapeId,label:item.label});
 }
 const labels=new Map(targets.map((target,i)=>[target.shapeId,'['+(i+1)+']']));
 const preview={...model,shapes:model.shapes.map(shape=>isRecord(shape)&&typeof shape.id==='string'&&labels.has(shape.id)?{...shape,text:labels.get(shape.id)}:shape)};
 return {kind:'labels',model,preview,targets,answer};
}
export function scoreDiagramLabels(task:Extract<DiagramTask,{kind:'labels'}>,values:unknown){
 if(!Array.isArray(values)||values.length!==task.targets.length||values.some(value=>typeof value!=='string'||value.length>500))return null;
 const matched=task.targets.map((target,i)=>scoreList([target.label],[values[i]],true)===1);
 return {score:matched.filter(Boolean).length/matched.length,value:values.join('\n'),missing:task.targets.filter((_,i)=>!matched[i]).map(target=>target.label),selected:undefined};
}


export function validStudentBoard(task:Extract<DiagramTask,{kind:'draw'|'complete'}>,board:unknown):board is Board{
 if(!isRecord(board)||!Array.isArray(board.shapes)||board.shapes.length>1000||board.shapes.length<task.preview.shapes.length)return false;
 const parsed=readLegacyBoard(board);
 if(!parsed||parsed.skipped)return false;
 const ids=new Set<string>();
 for(const [i,shape] of board.shapes.entries()){
  if(!isRecord(shape)||!validId(shape.id)||ids.has(shape.id))return false;
  ids.add(shape.id);
  if(i<task.preview.shapes.length){if(!sameStudyData(shape,task.preview.shapes[i]))return false;}
  else if(shape.t==='image')return false;
 }
 return true;
}
export function scoreDiagramDrawing(task:Extract<DiagramTask,{kind:'draw'|'complete'}>,board:unknown,description:unknown,score:unknown){
 if(!validStudentBoard(task,board)||board.shapes.length<=task.preview.shapes.length||typeof description!=='string'||description.length>3000||task.requireDescription&&!description.trim()||![0,0.5,1].includes(score as number))return null;
 return {score:score as number,value:description,missing:[],selected:undefined};
}
