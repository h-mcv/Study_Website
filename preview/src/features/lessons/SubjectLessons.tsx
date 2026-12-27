import {useState,type ReactNode} from 'react';
import {Button,RadioGroup} from '../../ui/controls';
import {CircuitExplorer,LogicExplorer,MarketExplorer,ProbabilityExplorer,ProjectileExplorer,QuadraticExplorer,TriangleExplorer,type CircuitParameters} from '../../../design-system/react-ui/education';
import {LensExplorer,initialLens} from '../../../design-system/react-ui/optics';
import {VirtualLab} from '../../../design-system/react-ui/VirtualLab';
import {SortingDemo} from '../../../design-system/react-ui/visual-learning';
import {AccountingWorksheet,AppliedMathsSimulator,BiologyDiagrams} from '../tools/SubjectPracticeTools';
import {MusicChords,MusicIntervals,MusicTheory} from '../tools/MusicPracticeTools';
import {PracticeLog,useActiveTime,usePracticeHistory} from '../practice/practice';
import {describeLessonKey,lessons,lessonsFor,type LessonId} from './lesson-catalogue';
import '../../ui/tokens.css';
import './lessons.css';

type Check={prompt:string;options:readonly string[];answer:string;explanation:string};
/** The check questions that came with the contributed lessons. */
const checks:Partial<Record<LessonId,Check>>={
 quadratics:{prompt:'What shape is a quadratic graph with a positive leading coefficient?',options:['Opens upwards','Opens downwards'],answer:'Opens upwards',explanation:'A positive a makes y grow large for large x on both sides.'},
 projectile:{prompt:'Which angle gives the longest range on level ground with no air resistance?',options:['30°','45°','60°'],answer:'45°',explanation:'Range is proportional to sin(2θ), which is largest at 45°.'},
 circuits:{prompt:'With the resistances fixed and the switch closed, what happens to the current when the voltage increases?',options:['Increases','Decreases','Stays the same'],answer:'Increases',explanation:'I = V/R, so current is proportional to voltage.'},
 market:{prompt:'In this model, what happens to equilibrium quantity when a per-unit tax increases?',options:['Increases','Decreases','Unchanged'],answer:'Decreases',explanation:'The tax widens the gap between buyer and seller prices.'}
};

function CheckQuestion({check}:{check:Check}){
 const [chosen,setChosen]=useState(''),[checked,setChecked]=useState(false);
 return <div className="sl-card sl-stack" role="group" aria-label="Check your understanding">
  <h3>Check your understanding</h3><p>{check.prompt}</p>
  <RadioGroup label="Your answer" options={check.options.map(label=>({id:label,label}))} value={chosen} onChange={value=>{setChosen(value);setChecked(false);}}/>
  <div className="sl-row"><Button disabled={!chosen} onClick={()=>setChecked(true)}>Check answer</Button></div>
  {checked&&<p role="status">{chosen===check.answer?'Correct. ':'Not quite. '}{check.explanation}</p>}
 </div>;
}

function Model({id}:{id:LessonId}):ReactNode{
 const [quadratic,setQuadratic]=useState({a:1,b:0,c:-2});
 const [triangle,setTriangle]=useState({base:8,height:6});
 const [projectile,setProjectile]=useState({speed:20,angle:45,gravity:9.81});
 const [circuit,setCircuit]=useState<CircuitParameters>({voltage:12,r1:6,r2:3,topology:'series',closed:true});
 const [lens,setLens]=useState(initialLens);
 const [market,setMarket]=useState({demand:100,tax:0});
 switch(id){
  case 'quadratics':return <QuadraticExplorer value={quadratic} onChange={setQuadratic}/>;
  case 'triangles':return <TriangleExplorer value={triangle} onChange={setTriangle}/>;
  case 'probability':return <ProbabilityExplorer/>;
  case 'projectile':return <ProjectileExplorer value={projectile} onChange={setProjectile}/>;
  case 'mechanics':return <AppliedMathsSimulator/>;
  case 'circuits':return <CircuitExplorer value={circuit} onChange={setCircuit}/>;
  case 'lens':return <LensExplorer value={lens} onChange={setLens}/>;
  case 'lab':return <VirtualLab/>;
  case 'market':return <MarketExplorer value={market} onChange={setMarket} expanded/>;
  case 'logic':return <LogicExplorer/>;
  case 'sorting':return <SortingDemo/>;
  case 'intervals':return <MusicIntervals/>;
  case 'chords':return <MusicChords/>;
  case 'theory':return <MusicTheory/>;
  case 'diagrams':return <BiologyDiagrams/>;
  case 'worksheet':return <AccountingWorksheet/>;
 }
}

const day=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));

export function SubjectLessons({subject}:{subject:{id:string;name:string;taxonomyId:string}}){
 const [open,setOpen]=useState<LessonId|null>(null);
 if(open)return <Lesson key={open} id={open} subject={subject} onClose={()=>setOpen(null)}/>;
 return <LessonList subject={subject} onOpen={setOpen}/>;
}

function LessonList({subject,onOpen}:{subject:{id:string;taxonomyId:string};onOpen:(id:LessonId)=>void}){
 const {records}=usePracticeHistory('lesson');
 return <section className="sl-ui sl-stack lesson-list" aria-label="Interactive lessons">
  <p className="sl-help">Hands-on models for practising ideas. They do not cover the whole course.</p>
  <ul>{lessonsFor(subject.taxonomyId).map(id=>{
   const last=records.find(record=>record.key===subject.taxonomyId+'/'+id);
   return <li key={id} className="sl-card">
    <div className="sl-stack"><strong>{lessons[id].title}</strong><span className="sl-help">{lessons[id].summary}</span>
     {last&&<span className="sl-help">Last practised {day(last.date)}</span>}</div>
    <Button variant="outline" aria-label={'Open '+lessons[id].title} onClick={()=>onOpen(id)}>Open</Button>
   </li>;
  })}</ul>
 </section>;
}

function Lesson({id,subject,onClose}:{id:LessonId;subject:{id:string;taxonomyId:string};onClose:()=>void}){
 const time=useActiveTime(false),check=checks[id];
 return <section className="sl-ui sl-stack lesson" aria-label={lessons[id].title} onPointerDownCapture={time.touch} onKeyDownCapture={time.touch} onInputCapture={time.touch}>
  <div className="sl-row"><Button variant="ghost" onClick={onClose}>← All lessons</Button></div>
  <h2 className="sl-card-heading">{lessons[id].title}</h2>
  <div className="lesson-model"><Model id={id}/></div>
  {check&&<CheckQuestion check={check}/>}
  <PracticeLog kind="lesson" entryKey={subject.taxonomyId+'/'+id} subjectId={subject.id} time={time} label={lessons[id].title} describe={describeLessonKey}/>
 </section>;
}
