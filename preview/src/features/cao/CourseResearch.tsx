import {useEffect,useMemo,useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {formatValue,normal,type Section} from './university-model';
import {loadAdditionalFacts,loadResearch,type CourseResearchProfile,type ResearchFact,type ResearchModule} from './course-research';
function title(key:string){return key.replaceAll('_',' ').replace(/^./,s=>s.toUpperCase());}
export function ResearchValue({value}:{value:unknown}){
 if(Array.isArray(value))return value.length?<div className="university-research-values">{value.map((v,i)=><div key={i}><ResearchValue value={v}/></div>)}</div>:null;
 if(value&&typeof value==='object')return <dl className="university-requirements">{Object.entries(value).map(([k,v])=><div key={k}><dt>{title(k)}</dt><dd><ResearchValue value={v}/></dd></div>)}</dl>;
 return <span>{formatValue(value)}</span>;
}
export function ResearchFacts({facts}:{facts:ResearchFact[]}){return <dl className="university-requirements">{facts.map((f,i)=><div key={f.label+i}><dt>{f.label}</dt><dd><ResearchValue value={f.value}/></dd></div>)}</dl>;}
function Modules({modules}:{modules:ResearchModule[]}){
 const years=[...new Set(modules.map(m=>String(m.year)))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const [year,setYear]=useState(years[0]??''),[path,setPath]=useState('');
 const inYear=modules.filter(m=>String(m.year)===year);
 const paths=[...new Set(inYear.flatMap(m=>m.pathway?[m.pathway]:[]))].sort();
 const filtered=inYear.filter(m=>!path||m.pathway===path);
 return <section className="card section sl-stack university-modules"><h2>Modules and curriculum</h2><p className="small">Published module listings and researched pathways. Availability, credit requirements and options can vary by cohort.</p><div className="university-actions"><SelectField label="Year" value={year} options={years.map(y=>({id:y,label:'Year '+y}))} onChange={v=>{setYear(v);setPath('');}}/>{paths.length>1&&<SelectField label="Pathway" value={path} options={[{id:'',label:'All pathways'},...paths.map(p=>({id:p,label:p}))]} onChange={setPath}/>}</div>
 <div className="university-module-list">{filtered.map((m,i)=><details key={i} className="university-module"><summary><div><strong>{m.title}</strong><span className="small">{[m.code,m.subject,m.term,m.pathway].filter(Boolean).join(' · ')}</span></div><div className="university-module-credit">{m.ects!==undefined&&<strong>{m.ects} ECTS</strong>}{m.status&&<span className="small">{m.status}</span>}</div></summary><div className="university-module-detail"><ResearchFacts facts={[{label:'Selection rules',value:m.selection_rule},{label:'Selection group',value:m.selection_group},{label:'Assessment',value:m.exam_coursework},{label:'Cohort',value:m.cohort},{label:'Further module information',value:m.additional}].filter(f=>f.value!==undefined&&f.value!==null&&f.value!=='')}/>{!m.selection_rule&&!m.selection_group&&!m.exam_coursework&&!m.cohort&&!m.additional&&<p className="small">No further module details in the supplied research.</p>}</div></details>)}</div><p className="small">{filtered.length} listed entries for this selection. Optional module menus are not a compulsory credit total.</p></section>;
}
export function CourseResearch({code,existingSections}:{code:string;existingSections:Section[]}){
 const [state,setState]=useState<{profile:CourseResearchProfile|null;facts:ResearchFact[]}|null>(null),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setState(null);setFailed(false);Promise.all([loadResearch(code),loadAdditionalFacts()]).then(([profile,extra])=>{if(active)setState({profile,facts:extra.get(code)??[]});}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[code,retry]);
 const sections=useMemo(()=>state?.profile?.sections.filter(s=>!existingSections.some(e=>normal(e.text)===normal(s.text)))??[],[state,existingSections]);
 if(failed)return <section className="card section sl-stack"><p role="alert">Additional course details could not load.</p><Button variant="outline" onClick={()=>setRetry(n=>n+1)}>Retry</Button></section>;
 if(!state)return <p role="status" className="small">Loading additional course details…</p>;
 const p=state.profile;if(!p&&!state.facts.length)return null;
 return <div className="sl-stack">{state.facts.length>0&&<section className="card section sl-stack"><details open={state.facts.length<=4||undefined}><summary><h2 style={{display:'inline'}}>Additional admissions information</h2></summary><p className="small">Historical scores, entry routes, intake allocations and information about the source period where available. These are not new admission guarantees.</p><ResearchFacts facts={state.facts}/></details></section>}{p&&<><section className="card section sl-stack"><h2>Detailed course research</h2><p className="small">{sections.length} additional research sections · {p.modules.length} module entries where available. Research dates: {p.checked}. Historical information is not a prediction of current requirements or outcomes.</p>{p.facts.length>0&&<ResearchFacts facts={p.facts}/>}
 {sections.map((s,i)=><details key={i} className="university-content-detail" open={i===0||undefined}><summary>{s.title}</summary><div className="university-content-body">{!/^official_fact[s]?$/.test(s.kind)&&<p className="small university-evidence-kind">{/anecdote|forum|testimonial|student_account|experience|graduate|self_report/.test(s.kind)?'Individual experience or nonrepresentative examples — not typical outcomes.':/editorial|analysis/.test(s.kind)?'Research interpretation — not a measured ranking or guarantee.':/secondary|mixed|conflict|limitation|unavailable/.test(s.kind)?'Qualified evidence — check the scope and limitations below.':'Research snapshot · '+title(s.kind)}</p>}<div className="university-prose">{s.text.split(/\n+/).filter(Boolean).map((text,j)=><p key={j}>{text}</p>)}</div></div></details>)}</section>
 {p.modules.length>0&&<Modules key={code} modules={p.modules}/>}
 {p.details.length>0&&<section className="card section sl-stack"><h2>Pathways, assessment and progression</h2>{p.details.map((d,i)=><details className="university-content-detail" key={i}><summary>{d.title}</summary><div className="university-content-body"><ResearchValue value={d.value}/></div></details>)}</section>}
 {p.caveats.length>0&&<section className="card section"><details><summary>Things to verify before applying</summary><ul className="university-source-list">{p.caveats.map((text,i)=><li key={i}>{text}</li>)}</ul></details></section>}</>}</div>;
}
