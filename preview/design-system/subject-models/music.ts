function isArray(value: unknown): boolean { return Array.isArray(value); }
export type NoteEvent = {pitch: number; startBeat: number; durationBeats: number};
export type IntervalDirection = 'ascending' | 'descending' | 'harmonic';
export type Difficulty = 'easy' | 'medium' | 'hard';
const INTERVALS = ["P1","m2","M2","m3","M3","P4","TT","P5","m6","M6","m7","M7","P8"];
const CHORDS = {"major":[0,4,7],"minor":[0,3,7],"diminished":[0,3,6],"augmented":[0,4,8],"dominant7":[0,4,7,10],"major7":[0,4,7,11],"minor7":[0,3,7,10]};
const SCALE = [0,2,4,5,7,9,11,12];
const CADENCES = {"perfect":[4,0],"imperfect":[0,4],"plagal":[3,0],"interrupted":[4,5]};
export type ChordQuality = keyof typeof CHORDS;
export type CadenceKind = keyof typeof CADENCES;
function rng(seed: number): () => number {
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new RangeError("Seed must be an unsigned 32-bit integer");
  let x=seed>>>0;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};
}
function pitch(value: number): number {
  if(!Number.isInteger(value)||value<0||value>127)throw new RangeError("MIDI pitch must be an integer from 0 to 127");
  return value;
}
function choose<T>(items: readonly T[],random: () => number): T {
  if(!isArray(items)||items.length===0)throw new RangeError("Select at least one valid category");
  return items[Math.floor(random()*items.length)]!;
}
function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}
export function intervalExercise(seed: number,semitones: readonly number[],directions: readonly IntervalDirection[],minPitch = 48,maxPitch = 84) {
  pitch(minPitch);pitch(maxPitch);
  if(minPitch>maxPitch)throw new RangeError("Invalid pitch range");
  const values=unique(semitones);
  if(!values.length||values.some(x=>!Number.isInteger(x)||x<0||x>12))throw new RangeError("Choose intervals from 0 to 12 semitones");
  const modes=unique(directions);
  if(!modes.length||modes.some(x=>x!=="ascending"&&x!=="descending"&&x!=="harmonic"))throw new RangeError("Choose valid directions");
  if(values.some(x=>x>maxPitch-minPitch))throw new RangeError("Pitch range cannot accommodate selected intervals");
  const random=rng(seed);
  const distance=choose(values,random),direction=choose(modes,random);
  const low=minPitch+Math.floor(random()*(maxPitch-minPitch-distance+1));
  const high=low+distance;
  const notes=direction==="harmonic"?[{pitch:low,startBeat:0,durationBeats:1},{pitch:high,startBeat:0,durationBeats:1}]:[{pitch:direction==="descending"?high:low,startBeat:0,durationBeats:1},{pitch:direction==="descending"?low:high,startBeat:1,durationBeats:1}];
  return {seed,answer:INTERVALS[distance]!,semitones:distance,direction,notes:distance===0&&direction==="harmonic"?notes.slice(0,1):notes};
}
export function chordExercise(seed: number,qualities: readonly ChordQuality[],inversions: readonly number[] = [0],minPitch = 48,maxPitch = 84) {
  pitch(minPitch);pitch(maxPitch);
  if(minPitch>maxPitch)throw new RangeError("Invalid pitch range");
  const allowed=unique(qualities),positions=unique(inversions);
  if(!allowed.length||allowed.some(q=>!Object.prototype.hasOwnProperty.call(CHORDS,q)))throw new RangeError("Unknown chord type");
  if(!positions.length||positions.some(i=>!Number.isInteger(i)||i<0||i>3))throw new RangeError("Unknown inversion");
  const variants=allowed.flatMap(q=>positions.filter(i=>i<CHORDS[q].length).map(inversion=>{
    const offsets=CHORDS[q].map((s,i)=>i<inversion?s+12:s).sort((a,b)=>a-b);
    return {quality:q,inversion,offsets};
  }));
  if(!variants.length)throw new RangeError("Selected inversions unavailable for selected chords");
  if(variants.some(v=>v.offsets[v.offsets.length-1]!-v.offsets[0]!>maxPitch-minPitch))throw new RangeError("Pitch range too narrow for selected voicings");
  const random=rng(seed),selected=choose(variants,random);
  const offsets=selected.offsets;
  const low=minPitch+Math.floor(random()*(maxPitch-minPitch-(offsets[offsets.length-1]!-offsets[0]!)+1));
  const root=low-offsets[0]!;
  return {seed,answer:selected.quality,inversion:selected.inversion,rootPitchClass:((root%12)+12)%12,notes:offsets.map(s=>({pitch:root+s,startBeat:0,durationBeats:2}))};
}
export function cadenceExercise(seed: number,kinds: readonly CadenceKind[],tonic = 60) {
  pitch(tonic);pitch(tonic+19);
  const options=unique(kinds);
  if(!options.length||options.some(k=>!Object.prototype.hasOwnProperty.call(CADENCES,k)))throw new RangeError("Unknown cadence type");
  const random=rng(seed),answer=choose(options,random);
  const degrees=CADENCES[answer];
  const notes=degrees.flatMap((degree,index)=>{
    const triad=[0,2,4].map(offset=>{
      const step=degree+offset;
      return {pitch:tonic+SCALE[step%7]!+12*Math.floor(step/7),startBeat:index*2,durationBeats:2};
    });
    return triad;
  });
  return {seed,answer,tonic,mode:"major",degrees:degrees.map(d=>d+1),notes};
}
export function dictationExercise(seed: number,bars: number,difficulty: Difficulty,tonic = 60,beatsPerBar = 4) {
  pitch(tonic);pitch(tonic+12);
  if(!Number.isInteger(bars)||bars<1||bars>8)throw new RangeError("Use 1–8 bars");
  if(![2,3,4].includes(beatsPerBar))throw new RangeError("Use 2, 3 or 4 beats per bar");
  if(!["easy","medium","hard"].includes(difficulty))throw new RangeError("Unknown difficulty");
  const random=rng(seed);
  const lengths=difficulty==="easy"?[1,2]:difficulty==="medium"?[.5,1,1.5,2]:[.25,.5,.75,1,1.5,2];
  const maxStep=difficulty==="easy"?1:difficulty==="medium"?2:4;
  const notes: NoteEvent[]=[];
  let degree=0;
  for(let bar=0;bar<bars;bar++){
    let beat=0;
    while(beat<beatsPerBar){
      const possible=lengths.filter(v=>v<=beatsPerBar-beat);
      const durationBeats=choose(possible,random);
      const last=bar===bars-1&&beat+durationBeats===beatsPerBar;
      if(last)degree=0;
      else if(notes.length){
        const moves=SCALE.map((_,i)=>i).filter(i=>Math.abs(i-degree)<=maxStep);
        degree=choose(moves,random);
      }
      notes.push({pitch:tonic+SCALE[degree]!,startBeat:bar*beatsPerBar+beat,durationBeats});
      beat+=durationBeats;
    }
  }
  return {seed,bars,beatsPerBar,difficulty,tonic,notes};
}
export function scoreDictation(expected: readonly NoteEvent[],submitted: readonly NoteEvent[]) {
  if(!isArray(expected)||!expected.length||!isArray(submitted)||expected.length>128||submitted.length>128)throw new RangeError("Use 1–128 expected notes and up to 128 submitted notes");
  for(const note of [...expected,...submitted]){
    pitch(note.pitch);
    if(!Number.isFinite(note.startBeat)||note.startBeat<0||!Number.isFinite(note.durationBeats)||note.durationBeats<=0)throw new RangeError("Invalid note timing");
  }
  // Score pitch and rhythm independently at each aligned onset; extra notes count against accuracy.
  const key=(n: NoteEvent)=>Math.round(n.startBeat*1000000);
  const expectedMap=new Map(expected.map(n=>[key(n),n]));
  const submittedMap=new Map(submitted.map(n=>[key(n),n]));
  if(expectedMap.size!==expected.length||submittedMap.size!==submitted.length)throw new RangeError("Dictation must be monophonic with unique note onsets");
  let pitches=0,rhythms=0;
  const feedback=expected.map(n=>{
    const actual=submittedMap.get(key(n));
    const pitchCorrect=actual!==undefined&&actual.pitch===n.pitch;
    const rhythmCorrect=actual!==undefined&&Math.abs(actual.durationBeats-n.durationBeats)<=1e-6;
    if(pitchCorrect)pitches++;if(rhythmCorrect)rhythms++;
    return {startBeat:n.startBeat,pitchCorrect,rhythmCorrect,missing:actual===undefined};
  });
  const extras=submitted.filter(n=>!expectedMap.has(key(n))).length;
  const denominator=expected.length+extras;
  return {pitchAccuracy:pitches/denominator,rhythmAccuracy:rhythms/denominator,overall:(pitches+rhythms)/(2*denominator),extras,feedback};
}
export function toPlaybackEvents(notes: readonly NoteEvent[],bpm: number) {
  if(!Number.isFinite(bpm)||bpm<30||bpm>240)throw new RangeError("Tempo must be 30–240 BPM");
  if(!isArray(notes)||notes.length>256)throw new RangeError("Too many notes");
  return notes.map(n=>{
    pitch(n.pitch);
    if(!Number.isFinite(n.startBeat)||n.startBeat<0||!Number.isFinite(n.durationBeats)||n.durationBeats<=0)throw new RangeError("Invalid note timing");
    const startSeconds=n.startBeat*60/bpm;
    const durationSeconds=n.durationBeats*60/bpm;
    if(!Number.isFinite(startSeconds)||!Number.isFinite(durationSeconds))throw new RangeError("Timing overflow");
    return {frequencyHz:440*Math.pow(2,(n.pitch-69)/12),startSeconds,durationSeconds};
  });
}
