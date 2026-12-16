import {useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {jcGrades,validateResult,type ResultInput} from './assessment-model.ts';
export function GradeResultEditor({title,result:r,save,close}:{title:string;result:Readonly<Record<string,unknown>>|null;save:(result:ResultInput|null)=>Promise<boolean>;close:()=>void}){
 const [kind,setKind]=useState(String(r?.markingType??'letter'));
 const [level,setLevel]=useState(r?.level==='O'?'O':'H'),[band,setBand]=useState(String(r?.band??1)),[letter,setLetter]=useState(String(r?.letter??'A')),[jc,setJc]=useState(String(r?.jcGrade??'merit'));
 const [unknown,setUnknown]=useState(typeof r?.percent!=='number'),[percent,setPercent]=useState(typeof r?.percent==='number'?String(r.percent):''),[notes,setNotes]=useState(typeof r?.notes==='string'?r.notes:'');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[clearing,setClearing]=useState(false);
 async function submit(clear=false){
  if(busy)return;
  const p=unknown?null:percent.trim()?Number(percent):NaN;
  const input:ResultInput=kind==='lc'?{markingType:'lc',level:level==='O'?'O':'H',band:Number(band),percent:p,notes}:kind==='jc'?{markingType:'jc',jcGrade:jc,percent:p,notes}:kind==='percent'?{markingType:'percent',percent:p,notes}:{markingType:'letter',letter,percent:p,notes};
  const problem=clear?null:validateResult(input);if(problem){setError(problem);return;}
  setBusy(true);setError('');try{if(await save(clear?null:input))close();else setError('Save not confirmed. Review account status before retrying.');}catch{setError('Save could not be completed.');}finally{setBusy(false);}
 }
 return <form className="sl-card sl-stack" onSubmit={e=>{e.preventDefault();void submit();}}><h3>{title}</h3>
 <SelectField label="Marking type" options={[{id:'percent',label:'Percentage only'},{id:'letter',label:'Letter grade'},{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} value={kind} onChange={setKind} disabled={busy}/>
 {kind==='lc'?<><SelectField label="Level" options={[{id:'H',label:'Higher'},{id:'O',label:'Ordinary'}]} value={level} onChange={setLevel} disabled={busy}/><SelectField label="Grade" options={Array.from({length:8},(_,i)=>({id:String(i+1),label:level+(i+1)}))} value={band} onChange={setBand} disabled={busy}/></>:kind==='percent'?null:kind==='jc'?<SelectField label="Grade" options={jcGrades.map(g=>({id:g[0],label:g[1]}))} value={jc} onChange={setJc} disabled={busy}/>:<SelectField label="Grade" options={['A','B','C','D','E','F'].map(id=>({id,label:id}))} value={letter} onChange={setLetter} disabled={busy}/>}
 <Checkbox label="Percentage unknown" checked={unknown} onChange={setUnknown} disabled={busy}/><TextInput label="Percentage" type="number" min={0} max={100} step="any" value={percent} onChange={e=>setPercent(e.target.value)} disabled={busy||unknown} required={!unknown}/><TextArea label="Result notes" value={notes} onChange={e=>setNotes(e.target.value)} maxLength={5000} disabled={busy}/>
 {error&&<p role="alert">{error}</p>}<div className="sl-row"><Button type="submit" disabled={busy||clearing}>Save result</Button><Button variant="outline" disabled={busy} onClick={close}>Cancel</Button>{r&&!clearing&&<Button variant="danger" disabled={busy} onClick={()=>setClearing(true)}>Clear result</Button>}</div>
 {clearing&&<div className="sl-stack"><p>Clear this recorded grade? Existing logged study work will be retained.</p><Button variant="danger" disabled={busy} onClick={()=>void submit(true)}>Confirm clear result</Button><Button variant="outline" disabled={busy} onClick={()=>setClearing(false)}>Keep result</Button></div>}</form>;
}
