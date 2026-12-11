import type {StudyCard} from './backup-decks.ts';
type Engine=Pick<SpeechSynthesis,'getVoices'|'speak'|'cancel'>;
/** Local browser speech only. Never transfer private cards to an AI or remote voice. */
function speakLocalText(text:string,engine:Engine,make:(text:string)=>SpeechSynthesisUtterance,limit:number):boolean{
 const term=text.trim();
 if(!term||term.length>limit)return false;
 try{
  const voices=engine.getVoices().filter(v=>v.localService===true);
  const voice=voices.find(v=>v.default)??voices.find(v=>v.lang.toLowerCase().startsWith('en-ie'))??voices[0];
  if(!voice)return false;
  const utterance=make(term);utterance.voice=voice;utterance.lang=voice.lang;
  engine.cancel();engine.speak(utterance);return true;
 }catch{return false;}
}
export function speakLocalTerm(text:string,engine:Engine,make:(text:string)=>SpeechSynthesisUtterance):boolean{return speakLocalText(text,engine,make,500);}
export function speakLocalVisible(text:string,engine:Engine,make:(text:string)=>SpeechSynthesisUtterance):boolean{return speakLocalText(text,engine,make,2000);}
/** Project the visible face only. Structured answers use the displayed text, not hidden media or stale cached back text. */
export function visibleCardSpeech(card:StudyCard,flipped:boolean):string{
 if(!flipped)return card.front;
 const a=card.answer;
 switch(a.kind){
  case 'term':case 'fallback':return card.back;
  case 'list':return a.items.join('. ');
  case 'timeline':return a.events.map(e=>[e.when,e.label].filter(Boolean).join(' — ')).join('. ');
  case 'info':case 'music':{
   const sections=a.sections.flatMap(s=>[s.heading,...s.points.flatMap(p=>[p.text,...p.subs])]).filter(Boolean);
   return (a.kind==='music'?[a.title,a.composer,...sections,...a.accepted,...a.uncertainties]:sections).filter(Boolean).join('. ');
  }
  case 'graph':return a.notes;
 }
}
