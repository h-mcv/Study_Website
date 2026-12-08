import { useState } from 'react';
import { Button, SelectField, TextInput } from '../../ui/controls';
import { elements, categories, periodicPos } from './periodic-data';
export function PeriodicTable(){
 const [q,setQ]=useState(''),[category,setCategory]=useState('all'),[selected,setSelected]=useState(1);
 const query=q.trim().toLowerCase(),matches=elements.filter(e=>(category==='all'||category===e.cat)&&(!query||e.name.toLowerCase().includes(query)||e.sym.toLowerCase()===query||String(e.z)===query));
 const element=elements.find(e=>e.z===selected);
 return <><h1>Periodic table</h1><section className="study-panel sl-stack"><TextInput label="Search elements" value={q} type="search" onChange={e=>setQ(e.target.value)} onClear={()=>setQ('')}/><SelectField label="Element category" value={category} onChange={setCategory} options={[{id:'all',label:'All elements'},...categories]}/><p role="status">{matches.length} matching elements</p>{element&&<div className="sl-card sl-stack" aria-live="polite"><strong className="sl-result-number">{element.sym} · {element.name}</strong><p>Atomic number {element.z} · Listed atomic mass {element.mass} · {element.cat}</p></div>}<div className="periodic-scroll" tabIndex={0} role="region" aria-label="Periodic table grid"><div className="periodic-grid">{elements.map(e=>{
 const p=periodicPos(e.z),match=matches.includes(e),color=categories.find(c=>c.id===e.cat)?.color;
 return <Button key={e.z} variant="outline" aria-label={e.name+' ('+e.sym+'), atomic number '+e.z} aria-pressed={e.z===selected} onClick={()=>setSelected(e.z)} className="periodic-element" style={{gridColumn:p.col,gridRow:p.row,borderTop:'3px solid '+(color??'currentColor'),opacity:match?1:.35}}><span>{e.z}</span><strong>{e.sym}</strong><span>{e.mass}</span></Button>;
 })}<span className="periodic-placeholder" style={{gridColumn:3,gridRow:6}}>57–71</span><span className="periodic-placeholder" style={{gridColumn:3,gridRow:7}}>89–103</span></div></div>{query&&matches.length>0&&<div className="app-tool-grid">{matches.map(e=><Button variant="outline" key={e.z} onClick={()=>setSelected(e.z)}>{e.name} ({e.sym})</Button>)}</div>}<p className="sl-help">Uses the original StudyLC element reference values, rounded for study. For exam calculations use the values in your supplied formula booklet.</p></section></>;
}
