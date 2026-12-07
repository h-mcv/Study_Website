import { useState, type FormEvent } from 'react';
import { Button, Checkbox, SelectField, TextInput } from '../../ui/controls';
import { answerMatches, conjugateIrish, conjugateSpanish, irishChoices, spanishExamples, spanishTenses, type ConjugationRow, type SpanishTense } from './conjugation';
import '../../ui/tokens.css';

const tenseLabels:Record<SpanishTense,string>={present:'Present',preterite:'Preterite',imperfect:'Imperfect',future:'Future'};
function Practice({rows,verb}:{rows:readonly ConjugationRow[];verb:string}){
 const [index,setIndex]=useState(0);
 const [answer,setAnswer]=useState('');
 const [checked,setChecked]=useState(false);
 const row=rows[index];
 if(!row)return null;
 const next=()=>{setIndex(i=>(i+1)%rows.length);setAnswer('');setChecked(false);};
 return <section className="sl-ui sl-tool sl-stack sl-card">
   <h3>Recall practice</h3>
   <p className="sl-help">Cover the table and type the form. Accents matter; capitalisation and curly apostrophes do not.</p>
   <p><strong>{verb}</strong> · {row.label}</p>
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();if(answer.trim())setChecked(true);}}>
     <TextInput label="Your conjugation" value={answer} maxLength={100} readOnly={checked} onChange={event=>setAnswer(event.target.value)} required/>
     <div className="sl-row"><Button type="submit" disabled={checked||!answer.trim()}>Check form</Button><Button variant="outline" onClick={next}>Next form</Button></div>
   </form>
   {checked&&<div role="status" className="sl-notice" data-tone={answerMatches(answer,row.answer)?'success':'info'}>{answerMatches(answer,row.answer)?'Correct form.':'Expected form: '+row.answer}</div>}
   <p className="sl-help">Form {index+1} of {rows.length} · Local practice only</p>
 </section>;
}
function ConjugationCalculator({language}:{language:'irish'|'spanish'}){
 const irish=language==='irish';
 const [verb,setVerb]=useState(irish?'bí':'hablar');
 const [tense,setTense]=useState<SpanishTense>('present');
 const [regular,setRegular]=useState(false);
 const [result,setResult]=useState<{verb:string;rows:ConjugationRow[]}|null>(null);
 const [error,setError]=useState('');
 const [practice,setPractice]=useState(false);
 const clear=()=>{setResult(null);setError('');setPractice(false);};
 function calculate(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   try{
     const rows=irish?conjugateIrish(verb):conjugateSpanish(verb,tense,regular);
     setResult({verb:verb.trim(),rows});setError('');setPractice(false);
   }catch(reason){setResult(null);setPractice(false);setError(reason instanceof Error?reason.message:'This form is unavailable.');}
 }
 return <>
   <h1>{irish?'Irish verb conjugator':'Spanish verb conjugator'}</h1>
   <p>{irish?'Practise the base past, present and future forms of eleven common irregular verbs. This is not a full person-by-person Irish conjugator.':'Look up supported irregular forms or use confirmed regular patterns. The current engine does not cover every stem change, spelling change or tense.'}</p>
   <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate}>
     {irish?<SelectField label="Irish verb" options={irishChoices.map(id=>({id,label:id}))} value={verb} onChange={value=>{setVerb(value);clear();}}/>:<>
       <SelectField label="Common Spanish verbs" options={[{id:'',label:'Choose an example'},...spanishExamples.map(id=>({id,label:id}))]} value={spanishExamples.some(item=>item===verb)?verb:''} onChange={value=>{if(value){setVerb(value);setRegular(false);clear();}}}/>
       <TextInput label="Spanish infinitive" value={verb} maxLength={80} required onChange={event=>{setVerb(event.target.value);setRegular(false);clear();}}/>
       <SelectField label="Tense" options={spanishTenses.map(id=>({id,label:tenseLabels[id]}))} value={tense} onChange={value=>{if(spanishTenses.includes(value as SpanishTense)){setTense(value as SpanishTense);setRegular(false);clear();}}}/>
       <Checkbox label="I know this verb follows the regular pattern for this tense" checked={regular} onChange={value=>{setRegular(value);clear();}}/>
     </>}
     <Button type="submit">Show conjugation</Button>
   </form>
   {error&&<p role="alert">{error}</p>}
   {result&&<section className="study-panel sl-ui sl-tool sl-stack">
     <h2>{result.verb}{!irish?' · '+tenseLabels[tense]:''}</h2>
     {!practice&&<div className="sl-table-scroll"><table className="sl-data-table" lang={irish?'ga':'es'}><caption>Conjugation forms</caption><thead><tr><th scope="col">{irish?'Tense':'Person'}</th><th scope="col">Form</th></tr></thead><tbody>{result.rows.map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{row.answer}</td></tr>)}</tbody></table></div>}
     <Button variant="outline" onClick={()=>setPractice(value=>!value)}>{practice?'Show conjugation table':'Practise these forms'}</Button>
     {practice&&<Practice key={result.verb+tense} rows={result.rows} verb={result.verb}/>}
     <p className="sl-help">Uses the existing StudyLC conjugation data and deterministic rules; unsupported forms are not generated by AI.</p>
   </section>}
 </>;
}
export function IrishVerbConjugator(){return <ConjugationCalculator language="irish"/>;}
export function SpanishVerbConjugator(){return <ConjugationCalculator language="spanish"/>;}
