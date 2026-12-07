import { useState } from 'react';
import { Button, Segmented, Switch } from '../../src/ui/controls';
import { Card, EmptyState, Stack } from './layout';
import { QuadraticExplorer, TriangleExplorer, ProjectileExplorer, CircuitExplorer, LogicExplorer, MarketExplorer, ProbabilityExplorer } from './education';
import type { CircuitParameters } from './education';
import { WireframeViewer, SketchBoard, SortingDemo } from './visual-learning';
import type { Sketch } from './visual-learning';
import { VirtualLab } from './VirtualLab';
import { LensExplorer, initialLens } from './optics';
import { MathNotationDemo } from './math-input';
import { FlashcardViewer, QuestionView, EducationalContent, LearningExperience } from './interactive-learning';
import type { ExperienceConfig, Question } from './interactive-learning';

const cards=[{id:'one',front:'What does acceleration measure?',back:'The rate of change of velocity.'},{id:'two',front:'State the formula for the resultant force.',back:'F = ma, for constant mass.'},{id:'three',front:'What is the SI unit of energy?',back:'The joule (J).'}];
const questions:readonly Question[]=[
 {id:'single',kind:'single',prompt:'Which of these is a vector?',options:[{id:'a',label:'Speed'},{id:'b',label:'Velocity'},{id:'c',label:'Mass'}],answer:['b'],explanation:'Velocity has both magnitude and direction.',hint:'Think about direction.'},
 {id:'multi',kind:'multiple',prompt:'Choose the quantities measured in metres.',options:[{id:'a',label:'Distance'},{id:'b',label:'Speed'},{id:'c',label:'Displacement'}],answer:['a','c'],explanation:'Speed is measured in metres per second.'},
 {id:'number',kind:'number',prompt:'A body travels 12 m in 3 s. What is its average speed in m/s?',answer:4,absoluteTolerance:.001,explanation:'Divide distance by time.'},
 {id:'text',kind:'text',prompt:'What is the SI unit of energy?',answers:['joule','joules','J'],explanation:'The joule is the SI derived unit of energy.'},
 {id:'order',kind:'order',prompt:'Order these steps for reviewing a practice question.',options:[{id:'a',label:'Read feedback'},{id:'b',label:'Attempt the question'},{id:'c',label:'Correct the error'}],answer:['b','a','c']}
];
const initialExperience:ExperienceConfig={version:1,title:'Explore projectile motion',description:'Adjust the launch angle and observe the range and peak height.',model:'projectile',parameters:{speed:20,angle:45,gravity:9.81}};
export function EducationDemo({id}:{id:string}){
 const [quad,setQuad]=useState({a:1,b:0,c:-2});
 const [triangle,setTriangle]=useState({base:8,height:6});
 const [projectile,setProjectile]=useState({speed:20,angle:45,gravity:9.81});
 const [physicsModel,setPhysicsModel]=useState('motion'),[lens,setLens]=useState(initialLens);
 const [circuit,setCircuit]=useState<CircuitParameters>({voltage:12,r1:6,r2:3,topology:'series',closed:true});
 const [market,setMarket]=useState({demand:100,tax:0});
 const [mode,setMode]=useState('circuit'),[labels,setLabels]=useState(false),[sketch,setSketch]=useState<Sketch>([]);
 const [index,setIndex]=useState(0),[revealed,setRevealed]=useState(false),[grade,setGrade]=useState('');
 const [question,setQuestion]=useState('single'),[attempt,setAttempt]=useState(0);
 const [experience,setExperience]=useState('projectile');
 function navigate(i:number){setIndex(i);setRevealed(false);setGrade('');}
 switch(id){
 case '38':return <QuadraticExplorer value={quad} onChange={setQuad}/>;
 case '39':return <TriangleExplorer value={triangle} onChange={setTriangle}/>;
 case '40':return <Stack><Segmented label="Physics model" options={[{id:'motion',label:'Projectile'},{id:'lens',label:'Thin lens'},{id:'lab',label:'Virtual lab'}]} value={physicsModel} onChange={setPhysicsModel}/>{physicsModel==='lab'?<VirtualLab/>:physicsModel==='lens'?<LensExplorer value={lens} onChange={setLens}/>:<ProjectileExplorer value={projectile} onChange={setProjectile}/>}</Stack>;
 case '41':return <Stack><Segmented label="Electronics model" options={[{id:'circuit',label:'Resistors'},{id:'logic',label:'Logic gates'}]} value={mode} onChange={setMode}/>{mode==='circuit'?<CircuitExplorer value={circuit} onChange={setCircuit}/>:<LogicExplorer/>}</Stack>;
 case '42':return <MarketExplorer value={market} onChange={setMarket} expanded/>;
 case '43':return <ProbabilityExplorer/>;
 case '44':return <Stack><Switch label="Vertex labels" checked={labels} onChange={setLabels}/><WireframeViewer labels={labels}/></Stack>;
 case '45':return <SketchBoard marks={sketch} onChange={setSketch} label="Isolated graph drawing preview"/>;
 case '46':return <SortingDemo/>;
 case '47':return <Stack><FlashcardViewer card={cards[index]} index={index} total={cards.length} revealed={revealed} onReveal={()=>setRevealed(v=>!v)} onPrevious={()=>navigate(Math.max(0,index-1))} onNext={()=>navigate(Math.min(cards.length-1,index+1))} onGrade={setGrade}/>{grade&&<p role="status">Illustrative feedback: {grade}. No review history was changed.</p>}</Stack>;
 case '48':return <Stack><Segmented label="Question type" options={[{id:'single',label:'MCQ'},{id:'multi',label:'Multiple'},{id:'number',label:'Number'},{id:'text',label:'Short answer'},{id:'order',label:'Ordering'}]} value={question} onChange={v=>{setQuestion(v);setAttempt(0);}}/><QuestionView key={attempt+question} question={questions.find(q=>q.id===question)??questions[0]}/><Button variant="outline" onClick={()=>setAttempt(a=>a+1)}>Try again</Button></Stack>;
 case '49':return <Stack><MathNotationDemo/><EducationalContent blocks={[{kind:'heading',text:'Newton’s second law'},{kind:'definition',label:'Resultant force',text:'The vector sum of all the forces acting on an object.'},{kind:'paragraph',text:'For constant mass, the resultant force equals mass multiplied by acceleration.'},{kind:'equation',text:'F = ma',label:'Force equals mass times acceleration'},{kind:'list',items:['Force: newtons (N)','Mass: kilograms (kg)','Acceleration: metres per second squared (m/s²)']},{kind:'table',headers:['Mass (kg)','Acceleration (m/s²)','Force (N)'],rows:[['2','3','6'],['5','4','20']]}]}/></Stack>;
 case '50':{
  const config:ExperienceConfig=experience==='quadratic'?{version:1,title:'Explore quadratics',description:'Change the coefficients and inspect the roots.',model:'quadratic',parameters:{a:1,b:0,c:-2}}:experience==='market'?{version:1,title:'Explore a market',description:'Change demand and tax to compare equilibrium outcomes.',model:'market',parameters:{demand:100,tax:0}}:initialExperience;
  return <Stack><Segmented label="Learning experience" options={[{id:'projectile',label:'Physics'},{id:'quadratic',label:'Maths'},{id:'market',label:'Economics'}]} value={experience} onChange={setExperience}/><LearningExperience config={config}/><Card title="Check your understanding"><QuestionView question={experience==='projectile'?{id:'p',kind:'single',prompt:'Which angle maximises range on level ground with no air resistance?',options:[{id:'a',label:'30°'},{id:'b',label:'45°'},{id:'c',label:'60°'}],answer:['b'],explanation:'Range is proportional to sin(2θ).'}:experience==='quadratic'?{id:'q',kind:'single',prompt:'What shape is a quadratic graph with positive leading coefficient?',options:[{id:'a',label:'Opens upwards'},{id:'b',label:'Opens downwards'}],answer:['a'] }:{id:'m',kind:'single',prompt:'What happens to quantity in this model when the per-unit tax increases?',options:[{id:'a',label:'Increases'},{id:'b',label:'Decreases'}],answer:['b']}}/></Card></Stack>;
 }
 default:return <EmptyState title="No demonstration"/>;
 }
}
