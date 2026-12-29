import {RollingText} from '../../motion/react';
import { useContext,useState } from 'react';
import {ParityContext} from '../../parity/presentation';
import { Button, Checkbox, SelectField, TextInput, Segmented } from '../../ui/controls';
import { bestSix, caoPoints, lcvpPoints, gradePoints } from '../cao/points';
type Row={id:string;name:string;grade:string;maths:boolean};
const grades=Object.keys(caoPoints).map(id=>({id,label:id}));
const gradeBands=['90–100%','80–89%','70–79%','60–69%','50–59%','40–49%','30–39%','0–29%'];
const linkNames:Record<string,string>={D:'Distinction',M:'Merit',P:'Pass'};
function ParityCaoCalculator(){
 const [step,setStep]=useState<'start'|'maths'|'main'>('start'),[level,setLevel]=useState<'H'|'O'>('H'),[rows,setRows]=useState<Row[]>([]),[tab,setTab]=useState('higher');
 const score=bestSix(rows);
 const tiles=(prefix:string,maths:boolean)=>Object.keys(caoPoints).filter(grade=>grade.startsWith(prefix)).map((grade,index)=><Button key={grade} className="cao-grid-tile" variant="outline" aria-label={(maths?'Maths grade ':'Add grade ')+grade} onClick={()=>{if(maths){setRows([{id:'maths',name:'Maths · '+grade,grade,maths:true}]);setStep('main');}else setRows(old=>old.length<10?[...old,{id:crypto.randomUUID(),name:grade,grade,maths:false}]:old);}}><strong>{grade}</strong><span className="small">{gradeBands[index]} +{gradePoints(grade,maths)}pts</span></Button>);
 const restart=()=>{setStep('start');setRows([]);setTab('higher');};
 return <div className="parity-tool-page"><div className="page-header"><div><h1>CAO Points Calculator</h1><p className="muted">A quick standalone scratchpad — it doesn't touch your logged exam results.</p></div></div>
 {step==='start'?<section className="card section cao-calc"><h2>Did you do Higher Level maths?</h2><div className="cao-calc-choice-row">{(['H','O'] as const).map(value=><Button key={value} className="cao-calc-choice" onClick={()=>{setLevel(value);setStep('maths');}}>{value==='H'?'Yes':'No'}</Button>)}</div></section>:step==='maths'?<section className="card section cao-calc"><h2>Enter your grade in maths</h2><div className="cao-grid">{tiles(level,true)}</div><Button variant="ghost" onClick={restart}>Back</Button></section>:<>
 <section className="card section cao-calc sl-stack"><strong className="small">Subjects: {rows.length}/10</strong><div className="cao-subjects-row">{rows.length?rows.map((row,index)=><div key={row.id} className={'cao-subject-chip'+(score.counted.has(row.id)?' counted':'')}><strong>{row.name}</strong><span className="small">{score.rows[index]!.points}pts</span>{row.maths&&/^H[1-6]$/.test(row.grade)&&<span className="cao-bonus-badge">+25</span>}<Button variant="ghost" size="sm" className="cao-chip-remove" aria-label={'Remove '+row.name} onClick={()=>setRows(old=>old.filter(item=>item.id!==row.id))}>×</Button></div>):<p className="empty">Add subjects below.</p>}</div><div className="cao-calc-total"><strong aria-label="Total points"><RollingText value={String(score.total)}/></strong><span className="small">points{rows.some(row=>row.maths&&/^H[1-6]$/.test(row.grade))?' (incl. HL Maths bonus)':''}</span></div>
 <Segmented label="Subject level" options={[{id:'higher',label:'Higher'},{id:'ordinary',label:'Ordinary'},{id:'lcvp',label:'LCVP Link'}]} value={tab} onChange={setTab}/>
 {rows.length<10?<div className="cao-grid">{tab==='lcvp'?Object.keys(lcvpPoints).map(grade=><Button key={grade} className="cao-grid-tile" variant="outline" disabled={rows.some(row=>Object.hasOwn(lcvpPoints,row.grade))} onClick={()=>setRows(old=>old.length<10&&!old.some(row=>Object.hasOwn(lcvpPoints,row.grade))?[...old,{id:crypto.randomUUID(),name:linkNames[grade]!,grade,maths:false}]:old)}><strong>{linkNames[grade]}</strong><span className="small">+{lcvpPoints[grade]}pts</span></Button>):tiles(tab==='higher'?'H':'O',false)}</div>:<p className="small">You've added the max of 10 subjects.</p>}
 <Button variant="ghost" onClick={restart}>Start over</Button></section>
 </>}
 </div>;
}
export function CaoPointsCalculator(){const parity=!!useContext(ParityContext);return parity?<ParityCaoCalculator/>:<DetailedCaoCalculator/>;}
function DetailedCaoCalculator(){
 const [rows,setRows]=useState<Row[]>([{id:'maths',name:'Mathematics',grade:'H1',maths:true}]);
 const score=bestSix(rows);
 const update=(id:string,patch:Partial<Row>)=>setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r));
 return <><h1>CAO points calculator</h1><p>Calculate a points scenario from the original StudyLC grading table. Check the rules for your admission year and any course-specific minimum requirements.</p>
 <section className="study-panel sl-stack"><div className="sl-card sl-stack"><span className="sl-help">Best six results</span><strong className="sl-metric" aria-label="Total points">{score.total} points</strong><progress className="sl-progress" value={score.total} max={625}/><p>{rows.length<6?'Fewer than six results entered.':'Six highest point values counted.'}</p></div>
 {rows.map((row,i)=><div className="sl-card sl-stack" key={row.id}><div className="sl-row"><strong>{row.name}</strong><span className="sl-grow"/><span>{score.rows[i]!.points} points · {score.counted.has(row.id)?'Counted':'Not counted'}</span><Button variant="ghost" onClick={()=>setRows(old=>old.filter(r=>r.id!==row.id))}>Remove result {i+1}</Button></div>
 <div className="planner-fields"><TextInput label={'Subject '+(i+1)} value={row.name} onChange={e=>update(row.id,{name:e.target.value})} maxLength={100}/><SelectField label={'Grade '+(i+1)} value={row.grade} options={[...grades,...(!row.maths?Object.keys(lcvpPoints).filter(()=>Object.hasOwn(lcvpPoints,row.grade)||!rows.some(r=>Object.hasOwn(lcvpPoints,r.grade))).map(id=>({id,label:'LCVP '+({D:'Distinction',M:'Merit',P:'Pass'} as Record<string,string>)[id]})):[])]} onChange={grade=>update(row.id,{grade})}/></div>
 <Checkbox label={'Mathematics result '+(i+1)} checked={row.maths} disabled={Object.hasOwn(lcvpPoints,row.grade)||!row.maths&&rows.some(r=>r.maths)} onChange={maths=>update(row.id,{maths})}/></div>)}
 <Button variant="outline" disabled={rows.length>=10} onClick={()=>setRows(old=>[...old,{id:crypto.randomUUID(),name:'Subject '+(old.length+1),grade:'H1',maths:false}])}>Add result</Button>
 <p className="sl-help">The +25 Higher Level Mathematics bonus applies to H1–H6 and is included before selecting the best six.</p></section>
 </>;
}
