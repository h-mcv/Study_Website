import {ScoreRing} from '../../motion/react';
import {useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {correctDiagramLabel,type DeckDiagram} from './deck-diagram.ts';
import {DeckDiagramImage} from './DeckDiagramImage';
import {shuffleStudyCards} from './backup-decks.ts';
/** Original per-deck label practice, separate from the adaptive question scheduler. */
export function DeckDiagramStudy({diagram}:{diagram:DeckDiagram}){
 const [queue]=useState(()=>shuffleStudyCards(diagram.points)),[index,setIndex]=useState(0),[answer,setAnswer]=useState(''),[checked,setChecked]=useState<boolean|null>(null),[score,setScore]=useState(0);
 const point=queue[index];
 if(!point)return <div role="status"><h4>Diagram practice complete</h4><ScoreRing percent={queue.length?Math.round(score*100/queue.length):0}/><p>{score} / {queue.length} correct</p></div>;
 return <section className="sl-stack" aria-label="Diagram label practice"><h4>Label the marked point</h4><p>Point {index+1} of {queue.length} · Practice stays in this tab.</p>
  <DeckDiagramImage diagram={diagram} active={point.id}/>
  <form onSubmit={event=>{event.preventDefault();if(checked!==null)return;const correct=correctDiagramLabel(point.label,answer);setChecked(correct);if(correct)setScore(n=>n+1);}}>
   <label>Label<NativeInput value={answer} maxLength={500} onChange={event=>setAnswer(event.currentTarget.value)} disabled={checked!==null}/></label>
   {checked===null?<NativeButton type="submit" disabled={!answer.trim()}>Check label</NativeButton>:<><p role="status">{checked?'Correct.':'Expected: '+point.label}</p><NativeButton type="button" onClick={()=>{setIndex(i=>i+1);setChecked(null);setAnswer('');}}>{index+1===queue.length?'See diagram results':'Next point'}</NativeButton></>}
  </form>
 </section>;
}
