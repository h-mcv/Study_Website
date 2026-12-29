import {useState} from 'react';
import {Button} from '../../ui/controls';
import type {StudyCard} from '../flashcards/backup-decks';

/** Answer, reveal, say how you did; missed cards come round again. Nothing is
 * saved and review dates do not move. */
export function QuickCardTest({cards,marked}:{cards:readonly StudyCard[];marked?:(()=>void)|undefined}){
 const [round,setRound]=useState<readonly StudyCard[]>(cards),[at,setAt]=useState(0),[shown,setShown]=useState(false),[missed,setMissed]=useState<StudyCard[]>([]);
 const card=round[at];
 function restart(next:readonly StudyCard[]){setRound(next);setAt(0);setShown(false);setMissed([]);}
 function mark(knew:boolean){if(!card)return;if(!knew)setMissed(old=>[...old,card]);setShown(false);setAt(at+1);}
 return <div className="quick-test" aria-label="Quick card test" role="group">
  {card?<>
   <div className="quick-progress"><span>Card {at+1} of {round.length}</span><progress max={round.length} value={at}/></div>
   <div className="quick-card">
    <p className="quick-front">{card.front}</p>
    {shown?<p className="quick-back">{card.back}</p>:<p className="quick-hint">Say or write your answer, then check it.</p>}
   </div>
   <div className="quick-actions">{shown?<><Button variant="outline" onClick={()=>mark(false)}>Missed it</Button><Button onClick={()=>mark(true)}>I knew it</Button></>:<Button onClick={()=>setShown(true)}>Show answer</Button>}</div>
  </>:<div className="quick-done">
   <strong>{round.length-missed.length} of {round.length}</strong>
   <p>{missed.length?'Go over the ones you missed while they are fresh.':'All of them. Nice.'}</p>
   <div className="quick-actions">{missed.length>0&&<Button onClick={()=>restart(missed)}>Retry {missed.length} missed</Button>}<Button variant="outline" onClick={()=>restart(cards)}>Start again</Button></div>
  </div>}
  <p className="quick-note">A quick check only: it is not marked and does not change your review dates.</p>
  {marked&&<Button variant="ghost" size="sm" onClick={marked}>Do a marked test instead</Button>}
 </div>;
}
