/** Local browser speech only. Never transfer private cards to an AI or remote voice. */
export function speakLocalTerm(text:string,engine:Pick<SpeechSynthesis,'getVoices'|'speak'|'cancel'>,make:(text:string)=>SpeechSynthesisUtterance):boolean{
 const term=text.trim();
 if(!term||term.length>500)return false;
 try{
  const voices=engine.getVoices().filter(v=>v.localService===true);
  const voice=voices.find(v=>v.default)??voices.find(v=>v.lang.toLowerCase().startsWith('en-ie'))??voices[0];
  if(!voice)return false;
  const utterance=make(term);utterance.voice=voice;utterance.lang=voice.lang;
  engine.cancel();engine.speak(utterance);return true;
 }catch{return false;}
}
