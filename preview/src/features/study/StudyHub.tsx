import {useState,type ReactNode} from 'react';
import {Button} from '../../ui/controls';
import {NativeButton} from '../../ui/native-controls';
import type {PlannerData} from '../planner/planner-model';
import type {StudyActivity} from '../learning/study-activities';
import type {ReviewSummary} from '../flashcards/review-summary';
import {activityHeading,activityKind,mistakeQuestions,testableDecks,type PracticeRequest} from './session-plan';

export type HubTab='today'|'practise'|'materials';
export const subjectName=(data:PlannerData,id:string)=>data.subjects.find(s=>s.id===id)?.name??'Assigned work';

export function HubTabs({tab,onTab,materials}:{tab:HubTab;onTab:(tab:HubTab)=>void;materials:boolean}){
 const tabs:[HubTab,string][]=[['today','Today'],['practise','Practise'],...(materials?[['materials','Materials'] as [HubTab,string]]:[])];
 return <div className="hub-tabs" role="tablist" aria-label="Study Mode sections">{tabs.map(([id,label])=><NativeButton unstyled type="button" role="tab" key={id} aria-selected={tab===id} onClick={()=>onTab(id)}>{label}</NativeButton>)}</div>;
}

/** What the session will actually do, in order, before it starts. */
export function PlanList({data,plan,removed,onRemove,onRestore}:{data:PlannerData;plan:StudyActivity[];removed:number;onRemove:(id:string)=>void;onRestore:()=>void}){
 return <section className="hub-plan" aria-label="Your plan">
  <div className="hub-section-head"><h4>Your plan</h4>{plan.length>0&&<span>{plan.length} {plan.length===1?'activity':'activities'} · about {plan.reduce((n,a)=>n+a.minutes,0)} min</span>}</div>
  {!plan.length&&<p className="hub-empty">Nothing is ready for this subject and time. Add class progress or material, pick something in Practise, or start a free timer.</p>}
  <ol>{plan.map((a,i)=>{const kind=activityKind(data,a);return <li key={a.id} className={'tone-'+kind.tone}>
   <span className="hub-step" aria-hidden="true">{i+1}</span>
   <div><span className="study-kind">{kind.label}</span><strong>{activityHeading(data,a)}</strong><small>{subjectName(data,a.subjectId)} · {a.minutes} min · {a.reason}</small></div>
   <NativeButton unstyled type="button" className="hub-remove" aria-label={'Leave out '+activityHeading(data,a)} title="Leave this out today" onClick={()=>onRemove(a.id)}>×</NativeButton>
  </li>;})}</ol>
  {removed>0&&<NativeButton unstyled type="button" className="hub-link" onClick={onRestore}>Put back {removed} left out</NativeButton>}
 </section>;
}

function Tile({tone,title,detail,children}:{tone:string;title:string;detail:string;children:ReactNode}){
 return <section className={'hub-tile tone-'+tone} aria-label={title}><h4>{title}</h4><p>{detail}</p>{children}</section>;
}
function Rows<T>({items,row}:{items:readonly T[];row:(item:T)=>{key:string;title:string;detail:string;start:()=>void}}){
 const [all,setAll]=useState(false);
 return <>
  <ul className="hub-rows">{(all?items:items.slice(0,4)).map(item=>{const r=row(item);return <li key={r.key}><NativeButton unstyled type="button" onClick={r.start}><span><strong>{r.title}</strong><small>{r.detail}</small></span><span aria-hidden="true">▶</span></NativeButton></li>;})}</ul>
  {items.length>4&&<NativeButton unstyled type="button" className="hub-link" onClick={()=>setAll(v=>!v)}>{all?'Show fewer':'Show all '+items.length}</NativeButton>}
 </>;
}

export function PractisePanel({data,review,pastSubjects,canReview,canCreate,onStart,onAddMaterial,bank}:{data:PlannerData;review:ReviewSummary|undefined;pastSubjects:ReadonlySet<string>;canReview:boolean;canCreate:boolean;
 onStart:(request:PracticeRequest)=>void;onAddMaterial:(()=>void)|undefined;bank:ReactNode}){
 const decks=canReview?testableDecks(data,review):[];
 const library=data.studyMaterials,active=(id:string)=>data.subjects.some(s=>s.id===id);
 const materials=(library?.materials??[]).filter(m=>m.kind!=='school-exam'&&active(m.subjectId)).map(m=>({...m,count:library!.questions.filter(q=>q.materialId===m.id).length})).filter(m=>m.count>0).sort((a,b)=>b.createdAt-a.createdAt);
 const mistakes=mistakeQuestions(data).filter(r=>active(r.material.subjectId));
 const retries=(data.savedPractice??[]).length;
 const wrong=data.subjects.map(s=>({id:s.id,name:s.name,rows:mistakes.filter(r=>r.material.subjectId===s.id)})).filter(s=>s.rows.length);
 const exams=data.subjects.filter(s=>pastSubjects.has(s.id));
 const sections=canCreate?(data.learningCoverage?.chapters??[]).filter(c=>active(c.subjectId)).flatMap(c=>c.sections.filter(s=>s.status!=='unseen').map(s=>({chapter:c,section:s}))):[];
 return <div className="hub-practise">
  <Tile tone="mistake" title="School test mistakes" detail={wrong.length?'Redo the questions where you lost marks.':'Upload a marked test and the questions you lost marks on appear here.'}>
   {wrong.length?<Rows items={wrong} row={s=>({key:s.id,title:s.name,detail:s.rows.length+(s.rows.length===1?' question · ':' questions · ')+s.rows.reduce((n,r)=>n+r.lost,0)+' marks lost',start:()=>onStart({type:'mistakes',subjectId:s.id})})}/>:
    onAddMaterial&&<Button variant="outline" size="sm" onClick={onAddMaterial}>Add a marked test</Button>}
   {retries>0&&<NativeButton unstyled type="button" className="hub-link" onClick={()=>onStart({type:'mistakes'})}>Practise all of these, plus saved questions due again</NativeButton>}
  </Tile>
  <Tile tone="question" title="Book and note questions" detail={materials.length?'Questions from your own material.':'Add a textbook chapter or your notes, then pull questions out of it.'}>
   {materials.length?<Rows items={materials} row={m=>({key:m.id,title:m.title,detail:subjectName(data,m.subjectId)+' · '+m.count+(m.count===1?' question':' questions'),start:()=>onStart({type:'material',materialId:m.id})})}/>:
    onAddMaterial&&<Button variant="outline" size="sm" onClick={onAddMaterial}>Add material</Button>}
  </Tile>
  <Tile tone="cards" title="Flashcard test" detail={decks.length?'Answer first, then check.':'Decks with cards and a subject appear here.'}>
   {decks.length>0&&<Rows items={decks} row={d=>({key:d.deckId,title:d.title,detail:subjectName(data,d.subjectId)+' · '+d.cards+(d.cards===1?' card':' cards')+(d.due?' · '+d.due+' due':''),start:()=>onStart({type:'deck',deckId:d.deckId,subjectId:d.subjectId,title:d.title})})}/>}
  </Tile>
  <Tile tone="cards" title="Make flashcards" detail="From a photo or PDF, or write them yourself for something you have studied.">
   {onAddMaterial&&<Button variant="outline" size="sm" onClick={onAddMaterial}>From notes or a book</Button>}
   {sections.length>0&&<Rows items={sections} row={r=>({key:r.section.id,title:r.section.title,detail:'Write cards · '+subjectName(data,r.chapter.subjectId)+' · '+r.chapter.title,start:()=>onStart({type:'cards',subjectId:r.chapter.subjectId,chapterId:r.chapter.id,sectionId:r.section.id})})}/>}
  </Tile>
  <Tile tone="exam" title="Past paper questions" detail="One part of a real SEC question, with the marking scheme.">
   {exams.length>0&&<Rows items={exams} row={s=>({key:s.id,title:s.name,detail:'Answer a question part',start:()=>onStart({type:'past',subjectId:s.id})})}/>}
   {bank}
  </Tile>
 </div>;
}
