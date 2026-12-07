import { intervalExercise, chordExercise, cadenceExercise, dictationExercise, scoreDictation, toPlaybackEvents } from './music.js';
function musicChecks(){
 let checks=0;
 const equal=(a: unknown,b: unknown)=>{checks++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const near=(a: number,b: number)=>{checks++;if(Math.abs(a-b)>1e-8)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(run: () => unknown)=>{checks++;let threw=false;try{run()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const interval=intervalExercise(123,[7],["descending"]);equal(interval.answer,"P5");equal(interval.notes[0].pitch-interval.notes[1].pitch,7);
 const harmonic=intervalExercise(100,[4],["harmonic"]);equal(harmonic.notes[0].startBeat,harmonic.notes[1].startBeat);equal(harmonic.notes[1].pitch-harmonic.notes[0].pitch,4);
 equal(intervalExercise(1,[0],["harmonic"]).notes.length,1);equal(JSON.stringify(intervalExercise(123,[1,5,7],["ascending","harmonic"])),JSON.stringify(intervalExercise(123,[1,5,7],["ascending","harmonic"])));
 rejects(()=>intervalExercise(1,[13],["ascending"]));rejects(()=>intervalExercise(1,[12],["ascending"],60,65));
 const chord=chordExercise(22,["minor"],[1]);equal(chord.answer,"minor");equal(chord.inversion,1);equal(chord.notes[1].pitch-chord.notes[0].pitch,4);equal(chord.notes[2].pitch-chord.notes[0].pitch,9);
 const seventh=chordExercise(12,["dominant7"],[3]);equal(seventh.notes.length,4);equal(seventh.inversion,3);rejects(()=>chordExercise(1,["major"],[3]));
 const cadence=cadenceExercise(55,["perfect"],60);equal(cadence.degrees.join(","),"5,1");equal(cadence.notes.map(n=>n.pitch).join(","),"67,71,74,60,64,67");
 equal(cadenceExercise(3,["interrupted"]).degrees.join(","),"5,6");equal(cadenceExercise(1,["plagal"]).degrees.join(","),"4,1");equal(cadenceExercise(2,["imperfect"]).degrees.join(","),"1,5");
 for(const difficulty of (["easy","medium","hard"] as const)){
   const exercise=dictationExercise(100,4,difficulty,60,3);
   near(exercise.notes.reduce((s,n)=>s+n.durationBeats,0),12);
   equal(exercise.notes[0].pitch,60);equal(exercise.notes[exercise.notes.length-1].pitch,60);
   for(const n of exercise.notes){equal(Math.floor(n.startBeat/3),Math.floor((n.startBeat+n.durationBeats-1e-7)/3));}
   equal(scoreDictation(exercise.notes,exercise.notes).overall,1);equal(scoreDictation(exercise.notes,[]).overall,0);
 }
 const notes=[{pitch:69,startBeat:0,durationBeats:1},{pitch:72,startBeat:1,durationBeats:1}];
 const wrong=[{pitch:69,startBeat:0,durationBeats:1},{pitch:71,startBeat:1,durationBeats:.5}];
 near(scoreDictation(notes,wrong).overall,.5);
 near(scoreDictation(notes,[...notes,{pitch:60,startBeat:2,durationBeats:1}]).overall,2/3);
 const events=toPlaybackEvents(notes,120);near(events[0].frequencyHz,440);near(events[1].startSeconds,.5);near(events[0].durationSeconds,.5);
 rejects(()=>dictationExercise(1,0,"easy"));rejects(()=>toPlaybackEvents(notes,0));rejects(()=>scoreDictation(notes,[notes[0],notes[0]]));
 return checks;
}
console.log('Music checks passed:', musicChecks());
