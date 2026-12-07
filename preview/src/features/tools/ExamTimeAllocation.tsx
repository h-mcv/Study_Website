import { useState, type FormEvent } from 'react';
import { Button, Checkbox, TextInput } from '../../ui/controls';
import { allocateExamTime } from '../../../design-system/subject-models/exam-time';
import { SampleExamPractice } from './SampleExamPractice';
import '../../ui/tokens.css';

const secondsLabel = (value:number) => Math.floor(value/60)+'m '+String(value%60).padStart(2,'0')+'s';
type QuestionRow={id:string;marks:string;preference:string;optional:boolean;selected:boolean};
const initialRows:QuestionRow[]=[
  {id:'q1',marks:'20',preference:'1',optional:false,selected:true},
  {id:'q2',marks:'30',preference:'1',optional:false,selected:true},
  {id:'q3',marks:'50',preference:'1',optional:false,selected:true}
];

export function ExamTimeAllocation(){
  const [rows,setRows]=useState(initialRows);
  const [required,setRequired]=useState('1');
  const [result,setResult]=useState<ReturnType<typeof allocateExamTime>|null>(null);
  const [error,setError]=useState('');
  const [practice,setPractice]=useState(false);
  const clear=()=>{setResult(null);setError('');};
  function update(id:string,patch:Partial<QuestionRow>){setRows(current=>current.map(row=>row.id===id?{...row,...patch}:row));clear();}
  function calculate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    const minutes=(name:string)=>Number(fields.get(name))*60;
    const optional=rows.filter(row=>row.optional);
    try{
      const data=allocateExamTime({durationSeconds:minutes('duration'),readingSeconds:minutes('reading'),reviewSeconds:minutes('review'),
        questions:rows.map(row=>({id:row.id,marks:Number(row.marks),multiplier:Number(row.preference)})),
        choices:optional.length?[{id:'choice',options:optional.map(row=>row.id),required:Number(required),selected:optional.filter(row=>row.selected).map(row=>row.id)}]:[]});
      setResult(data);setError('');
    }catch(reason){setResult(null);setError(reason instanceof Error?reason.message:'Check the exam timing inputs.');}
  }
  return <>
    <h1>Examination time allocation calculator</h1>
    <p>Enter the structure of your own paper. The allocation is a suggested strategy, not an official examination rule.</p>
    <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate} onChange={clear}>
      <div className="planner-fields">
        <TextInput name="duration" label="Exam duration (minutes)" type="number" min={1} max={1440} defaultValue={120} required/>
        <TextInput name="reading" label="Reading time (minutes)" type="number" min={0} defaultValue={5} required/>
        <TextInput name="review" label="Review time (minutes)" type="number" min={0} defaultValue={5} required/>
      </div>
      <h2>Questions</h2>
      <p className="sl-help">Use a time preference of 1 for normal weighting, or a larger value for a question that needs more time. One optional group is supported in this preview.</p>
      {rows.map((row,index)=><fieldset key={row.id} className="sl-fieldset sl-stack sl-card">
        <legend>Question {index+1}</legend>
        <div className="planner-fields">
          <TextInput label={'Marks for question '+(index+1)} type="number" min={1} max={1000} value={row.marks} required onChange={e=>update(row.id,{marks:e.target.value})}/>
          <TextInput label={'Time preference for question '+(index+1)} type="number" min={.25} max={4} step=".25" value={row.preference} required onChange={e=>update(row.id,{preference:e.target.value})}/>
        </div>
        <Checkbox label={'Question '+(index+1)+' is optional'} checked={row.optional} onChange={value=>update(row.id,{optional:value,selected:!value})}/>
        {row.optional&&<Checkbox label={'Choose question '+(index+1)} checked={row.selected} onChange={value=>update(row.id,{selected:value})}/>}
        <Button variant="ghost" disabled={rows.length<=1} onClick={()=>{setRows(current=>current.filter(item=>item.id!==row.id));clear();}}>Remove question {index+1}</Button>
      </fieldset>)}
      {rows.some(row=>row.optional)&&<TextInput label="Number of optional questions to answer" type="number" min={0} max={rows.filter(row=>row.optional).length} value={required} required onChange={e=>{setRequired(e.target.value);clear();}}/>}
      <div className="sl-row"><Button variant="outline" disabled={rows.length>=20} onClick={()=>{setRows(current=>[...current,{id:crypto.randomUUID(),marks:'20',preference:'1',optional:false,selected:true}]);clear();}}>Add question</Button><Button type="submit">Allocate time</Button></div>
    </form>
    <div aria-live="polite">
      {error&&<p role="alert">{error}</p>}
      {result&&<section className="study-panel sl-ui sl-tool sl-stack">
        <h2>Suggested timing</h2>
        <p>{result.totalMarks} marks · {secondsLabel(result.workingSeconds)} writing time</p>
        <p>Reading: {secondsLabel(result.readingSeconds)} · Review: {secondsLabel(result.reviewSeconds)}</p>
        <div className="sl-table-scroll"><table className="sl-data-table"><caption>Question time allocations</caption>
          <thead><tr><th scope="col">Question</th><th scope="col">Marks</th><th scope="col">Time</th><th scope="col">Finish by (elapsed)</th></tr></thead>
          <tbody>{result.allocations.map(item=><tr key={item.id}><th scope="row">Question {rows.findIndex(row=>row.id===item.id)+1}</th><td>{item.marks}</td><td>{secondsLabel(item.seconds)}</td><td>{secondsLabel(item.endSeconds)}</td></tr>)}</tbody>
        </table></div>
        {result.allocations.map(item=><div key={item.id} className="sl-stack"><label htmlFor={'allocation-'+item.id}>Question {rows.findIndex(row=>row.id===item.id)+1}: {secondsLabel(item.seconds)}</label><progress id={'allocation-'+item.id} className="sl-progress" value={item.seconds} max={result.workingSeconds}/></div>)}
        <p className="sl-help">Begin review after {secondsLabel(result.reviewStartsAtSeconds)}.</p>
      </section>}
    </div>
    <section className="study-panel">
      <h2>Try a sample timed practice</h2>
      <p>Original, illustrative mathematics questions. Not official past-paper content or a prediction of examination marks.</p>
      {!practice?<Button variant="outline" onClick={()=>setPractice(true)}>Open sample practice</Button>:<SampleExamPractice/>}
    </section>
  </>;
}
