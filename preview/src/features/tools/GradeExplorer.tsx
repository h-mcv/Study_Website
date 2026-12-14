import {useContext,useState} from 'react';
import {ParityContext} from '../../parity/presentation';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import type {CSSProperties} from 'react';
import {GRADE_EXPLORER_BANDS,sortedGradeRows} from './grade-explorer-model';
export function GradeExplorer(){
 const presentation=useContext(ParityContext),parity=!!presentation;
 const [mine,setMine]=useState(false),[target,setTarget]=useState('625');
 const [query,setQuery]=useState(''),[core,setCore]=useState(false),[sort,setSort]=useState('subject'),[selected,setSelected]=useState<{name:string;index:number}|null>(null);
 const mySubjects=presentation?.identity.status==='account'?presentation.identity.subjectNames:undefined;
 const rows=sortedGradeRows(query,core,sort,mine&&mySubjects?mySubjects:undefined),row=rows.find(r=>r.name===selected?.name);
 if(parity){
  function sortButtons(label:string,items:readonly (readonly [string,string])[]){
   return <div className="grade-explorer-option-group"><div className="small">{label}</div><div className="grade-explorer-controls" role="group" aria-label={label}>{items.map(([id,text])=>
    <NativeButton type="button" className={'button '+(sort===id?'primary':'ghost')} key={id} aria-pressed={sort===id} onClick={()=>{setSort(id);setSelected(null);}}>{text}</NativeButton>)}
    {label==='Sort by'&&sort==='points'&&<NativeInput className="grade-explorer-select" aria-label="Target points" type="number" min={0} max={625} step={1} value={target} onChange={event=>setTarget(event.currentTarget.value)}/>}
   </div></div>;
  }
  return <div className="parity-tool-page parity-grade-explorer">
   <div className="page-header"><div><h1>Grade Explorer</h1><p className="muted">Compare Leaving Certificate Higher Level subject grade distributions.</p></div></div>
   <section className="card section">
    <div className="grade-explorer-toolbar">
     <div><h2>Leaving Certificate grade explorer</h2><p className="small">Click any section for its percentage. The 2026 distributions are fallback estimates.</p></div>
     <div className="grade-explorer-controls">
      <label className="grade-explorer-toggle"><NativeInput type="checkbox" checked={mine} onChange={event=>{setMine(event.currentTarget.checked);setSelected(null);}}/> My subjects</label>
      <label className="grade-explorer-toggle"><NativeInput type="checkbox" checked={core} onChange={event=>{setCore(event.currentTarget.checked);setSelected(null);}}/> Exclude niche subjects</label>
     </div>
    </div>
    {sortButtons('Sort by',[['subject','Subject Name'],['average','Average Points'],['candidates','Candidates'],['points','Subjects at points total']])}
    {sortButtons('Sort by grades',GRADE_EXPLORER_BANDS.map((band,index)=>['grade-'+index,band.label+(index<2?' (A1/A2-B1)':'')]))}
    {sortButtons('Sort by grade bracket',[['bracket-2','H1-H2'],['bracket-4','H1-H4'],['bracket-5','H1-H5'],['pass','Pass'],['grade-7','0-29']])}
    <div className="grade-explorer-option-group"><div className="small">Change year</div><div className="grade-explorer-controls">{Array.from({length:16},(_,i)=>2026-i).map(year=>
     <NativeButton type="button" className={'button '+(year===2026?'primary':'ghost')} key={year} disabled={year!==2026} aria-pressed={year===2026}>{year}</NativeButton>)}</div></div>
    <div className="grade-explorer-option-group"><div className="small">Change level</div><div className="grade-explorer-controls"><NativeButton type="button" className="button primary" disabled aria-pressed>Higher</NativeButton><NativeButton type="button" className="button ghost" disabled>Ordinary</NativeButton></div></div>
    <div className="grade-explorer-scroll"><div className="grade-explorer-chart">
     {(mine&&!mySubjects?[]:rows).map(r=><div key={r.name} className="grade-explorer-row">
      <div className="grade-explorer-label" title={r.name}>{r.name}</div>
      <div className="grade-explorer-bar">{r.distribution.map((v,i)=>v>0&&<NativeButton key={i} type="button"
       className={'grade-explorer-segment'+(selected?.name===r.name&&selected.index===i?' selected':'')}
       aria-label={r.name+' '+GRADE_EXPLORER_BANDS[i]!.label+': '+v.toFixed(1)+'%'} onClick={()=>setSelected({name:r.name,index:i})}
       style={{flex:v,background:GRADE_EXPLORER_BANDS[i]!.color}}/>)}</div>
      <div className="grade-explorer-average" style={{'--average':Math.min(100,r.averagePoints)+'%'} as CSSProperties} title={r.averagePoints+' average points'}><span>{r.averagePoints}</span></div>
      <span className="grade-explorer-total">{r.candidates?.toLocaleString('en-IE')??'—'}</span>
     </div>)}
     {(!rows.length||mine&&!mySubjects)&&<p className="empty">No subjects match those filters yet. Add subjects in Classes to use “My subjects”.</p>}
    </div></div>
    <div className="grade-explorer-legend">{GRADE_EXPLORER_BANDS.map(b=><span key={b.label}><i style={{background:b.color}}/>{b.label}</span>)}</div>
    {sort==='points'&&<div className="grade-explorer-detail"><strong>Points-total ordering is unavailable in the published subject tables.</strong><p className="small">The data gives each subject’s entries and grade distribution. Individual subject combinations are unavailable.</p></div>}
    {row&&selected?<div className="grade-explorer-detail" role="status"><strong>{row.name} · {GRADE_EXPLORER_BANDS[selected.index]!.label}: {row.distribution[selected.index]?.toFixed(1)}% (estimated)</strong><p className="small">{row.candidates?.toLocaleString('en-IE')??'Unavailable'} candidates · Average estimated CAO points: {row.averagePoints}</p></div>:<p className="small">Click a coloured section to see its estimated percentage.</p>}
    <div className="grade-explorer-source"><span>Careers Portal · Leaving Certificate Higher Level 2026 explorer · {(mine&&!mySubjects?0:rows.reduce((sum,r)=>sum+(r.candidates??0),0)).toLocaleString('en-IE')} candidates shown</span><a href="https://careersportal.ie/school/lc_marks_distribution.php" target="_blank" rel="noopener noreferrer">Open Careers Portal source →</a></div>
   </section>
  </div>;
 }
 return <><h1>Leaving Certificate grade explorer</h1><p>Explore the original site's 2026 Higher Level fallback grade distributions. These are legacy estimates, not verified official results; they should not be used to predict your own grade or choose a subject based on an assumed probability.</p>
 <div className="sl-card sl-stack"><TextInput label="Search subjects" value={query} onChange={e=>setQuery(e.target.value)}/><Checkbox label="Exclude niche subjects" checked={core} onChange={setCore}/><SelectField label="Sort by" value={sort} onChange={setSort} options={[{id:'subject',label:'Subject name'},{id:'average',label:'Estimated average points'},{id:'candidates',label:'Archived candidate count'},{id:'pass',label:'H1–H7 share'},...GRADE_EXPLORER_BANDS.map((b,i)=>({id:'grade-'+i,label:b.label+' share'}))]}/><p>2026 · Higher Level only · {rows.length} subjects</p>
 <div style={{display:'flex',flexWrap:'wrap',gap:12}}>{GRADE_EXPLORER_BANDS.map(b=><span key={b.label}><span aria-hidden="true" style={{display:'inline-block',width:10,height:10,background:b.color,marginRight:5}}/>{b.label}</span>)}</div>
 {rows.map(r=><div key={r.name} className="sl-stack"><div className="sl-row"><strong>{r.name}</strong><span className="sl-grow"/><span>{r.averagePoints} estimated pts</span></div><div style={{display:'flex',height:32,overflow:'hidden',borderRadius:7}}>{r.distribution.map((v,i)=>v>0&&<Button key={i} size="sm" variant="ghost" aria-label={r.name+' '+GRADE_EXPLORER_BANDS[i]!.label+': '+v+'%'} title={GRADE_EXPLORER_BANDS[i]!.label+': '+v+'%'} onClick={()=>setSelected({name:r.name,index:i})} style={{flex:v,minWidth:0,padding:0,border:0,borderRadius:0,background:GRADE_EXPLORER_BANDS[i]!.color}}/>)}</div></div>)}
 {!rows.length&&<p>No subjects match.</p>}{row&&selected&&<div className="sl-card" role="status">{row.name} · {GRADE_EXPLORER_BANDS[selected.index]!.label}: {row.distribution[selected.index]}% (estimated) · Archived candidate count: {row.candidates?.toLocaleString('en-IE')??'unavailable'}</div>}</div><p>Individual student subject combinations and points-total ordering are unavailable. Other years and Ordinary Level are not included in this dataset.</p><a href="https://careersportal.ie/school/lc_marks_distribution.php" target="_blank" rel="noopener noreferrer">Check the original Careers Portal reference</a></>;
}
