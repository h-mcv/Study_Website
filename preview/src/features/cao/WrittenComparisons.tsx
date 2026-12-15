import {useEffect,useState} from 'react';
import {Button,TextInput} from '../../ui/controls';
import {comparisonName,validateComparisons,type WrittenComparison} from './written-comparison-model';
import {normal,type UniversityCatalogue,type ComparisonGroup} from './university-model';
import courseLinkData from './deep-research/comparison-links.json';
import comparisonDetails from './supplemental/comparison-details.json';
import {ResearchValue} from './CourseResearch';
const courseLinks:Record<string,string[]>=courseLinkData;
function participantCodes(row:{id:string;codes:string[]}){return [...new Set([...(courseLinks[row.id]??row.codes),...row.codes])];}
function displayName(row:{id:string;codes:string[]},catalogue:UniversityCatalogue){return comparisonName({type:'group',id:row.id,codes:participantCodes(row)},catalogue.courses);}
function matchesCourse(group:ComparisonGroup,code:string){return participantCodes(group).includes(code);}
const parts=import.meta.glob('./comparisons/part-*.json',{import:'default'});
let pending:Promise<WrittenComparison[]>|undefined;
function load(catalogue:UniversityCatalogue){
 if(!pending)pending=Promise.all(Object.values(parts).map(fn=>fn())).then(chunks=>validateComparisons(chunks.flatMap(c=>{if(!Array.isArray(c))throw Error('Invalid comparison data');return c as WrittenComparison[];}),catalogue.groups)).catch(e=>{pending=undefined;throw e;});
 return pending;
}
function useComparisons(catalogue:UniversityCatalogue,enabled=true){
 const [rows,setRows]=useState<WrittenComparison[]|null>(null),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{if(!enabled)return;let active=true;setFailed(false);load(catalogue).then(r=>{if(active)setRows(r);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[catalogue,retry,enabled]);
 return {rows,failed,retry:()=>setRetry(n=>n+1)};
}
function ComparisonBody({row,catalogue,onCourse}:{row:WrittenComparison;catalogue:UniversityCatalogue;onCourse:(code:string)=>void}){
 const codes=participantCodes(row);
 const additional=comparisonDetails.find(item=>item.id===row.id)?.sections??[];
 const courseName=(code:string)=>{const c=catalogue.courses.find(item=>item.code===code);return c?c.title+' · '+c.college:code;};
 return <div className="sl-stack university-written"><div className="university-actions">{codes.map(code=><Button key={code} size="sm" variant="outline" onClick={()=>onCourse(code)}>{code} · {courseName(code)}</Button>)}</div><p className="small">Research comparison · historical 2026 admissions information. Check current details with the institutions.</p>{row.sections.map((section,i)=><div key={section.title} className="university-content-detail"><details className="university-written-section" open={i===0||undefined}><summary><h3>{section.title}</h3></summary><div className="university-written-entries">{section.entries.map((entry,j)=><article key={j} className="university-written-entry"><h4>{entry.heading}</h4>{entry.values.length>0&&<dl className="university-comparison-values">{entry.values.map((value,k)=><div key={k}><dt>{catalogue.courses.some(c=>c.code===value.label)?courseName(value.label):value.label}</dt><dd>{value.value}</dd></div>)}</dl>}{entry.note&&<div className="university-prose">{entry.note.split(/\n+/).filter(Boolean).map((note,k)=><p key={k}>{note}</p>)}</div>}</article>)}</div></details></div>)}{additional.map((section,i)=><details key={'extra-'+i} className="university-content-detail"><summary><h3 style={{display:'inline'}}>{section.title}</h3></summary><div className="university-content-body"><ResearchValue value={section.value}/></div></details>)}{row.gaps.length>0&&<details><summary>Limitations and things to verify</summary><ul className="university-source-list">{row.gaps.map((gap,i)=><li key={i}>{gap}</li>)}</ul></details>}</div>;
}
export function CourseComparisons({catalogue,courseCode,onCourse}:{catalogue:UniversityCatalogue;courseCode:string;onCourse:(code:string)=>void}){
 const groups=catalogue.groups.filter(g=>matchesCourse(g,courseCode));
 const {rows,failed,retry}=useComparisons(catalogue,groups.length>0);
 if(!groups.length)return null;
 if(!rows)return <section className="card section sl-stack university-written-links"><h2>Written comparisons</h2>{failed?<><p role="alert">Written comparisons could not be loaded.</p><Button onClick={retry}>Retry</Button></>:<p role="status">Loading written comparisons…</p>}</section>;
 return <section className="card section sl-stack university-written-links" aria-label="Written comparisons"><h2>Written comparisons</h2>{rows.filter(row=>groups.some(g=>g.id===row.id)).map((row,i)=><details key={row.id} className="university-content-detail" open={i===0||undefined}><summary>{displayName(row,catalogue)}</summary><div className="university-content-body"><ComparisonBody row={row} catalogue={catalogue} onCourse={onCourse}/></div></details>)}</section>;
}
// Retain existing bookmarked comparison URLs; the primary reading experience is embedded in the course profile.
export function WrittenComparisons({catalogue,selectedId,fromCourse,onOpen,onBack,onCourse}:{catalogue:UniversityCatalogue;selectedId:string|null;fromCourse:string|null;onOpen:(id:string)=>void;onBack:()=>void;onCourse:(code:string)=>void}){
 const {rows,failed,retry}=useComparisons(catalogue);const [query,setQuery]=useState('');
 if(!rows)return <section className="card section sl-stack">{failed?<><p role="alert">Written comparisons could not be loaded.</p><Button onClick={retry}>Retry</Button></>:<p role="status">Loading written comparisons…</p>}</section>;
 const selected=rows.find(row=>row.id===selectedId);
 if(selectedId&&!selected)return <section className="card section sl-stack"><p>Comparison not found.</p><Button onClick={onBack}>Go back</Button></section>;
 if(!selected)return <div className="sl-stack"><section className="card section sl-stack"><h2>Written comparisons</h2><TextInput label="Search comparisons" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')} placeholder="Course, college or CAO code"/></section><div className="university-results">{rows.filter(row=>normal(displayName(row,catalogue)+' '+participantCodes(row).join(' ')).includes(normal(query))).map(row=><article className="university-written-link" key={row.id}><div><strong>{displayName(row,catalogue)}</strong><p className="small">{participantCodes(row).join(' · ')}</p></div><Button variant="outline" onClick={()=>onOpen(row.id)}>Read comparison →</Button></article>)}</div></div>;
 return <div className="sl-stack"><Button variant="ghost" onClick={onBack}>{fromCourse?'← Back to course':'← All written comparisons'}</Button><section className="card section sl-stack"><h2>{displayName(selected,catalogue)}</h2><ComparisonBody row={selected} catalogue={catalogue} onCourse={onCourse}/></section></div>;
}
