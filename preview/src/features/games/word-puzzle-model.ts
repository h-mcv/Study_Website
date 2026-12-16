import { shuffle, type Random } from './game-model.ts';
import { WORDLE_ANSWERS, WORDLE_GUESSES, CONNECTIONS_PUZZLES, CROSSWORD_BANK } from './word-puzzle-data.ts';

export type LetterResult='correct'|'present'|'absent';
export function evaluateWord(guess:string,answer:string):LetterResult[]{
 if(!/^[A-Z]{5}$/.test(guess)||!/^[A-Z]{5}$/.test(answer))throw Error('Use five letters.');
 const result:LetterResult[]=Array(5).fill('absent'),counts=new Map<string,number>();
 for(let i=0;i<5;i++){if(guess[i]===answer[i])result[i]='correct';else counts.set(answer[i]!,1+(counts.get(answer[i]!)??0));}
 for(let i=0;i<5;i++)if(result[i]!=='correct'&&(counts.get(guess[i]!)??0)>0){result[i]='present';counts.set(guess[i]!,counts.get(guess[i]!)!-1);}
 return result;
}
const allowed=new Set(WORDLE_GUESSES);
export type WordGuess={word:string;result:LetterResult[]};
export type WordGame={answer:string;guesses:WordGuess[];status:'playing'|'won'|'lost'};
export const startWordGame=(random:Random=Math.random):WordGame=>({answer:WORDLE_ANSWERS[Math.floor(random()*WORDLE_ANSWERS.length)]!,guesses:[],status:'playing'});
export function submitWord(state:WordGame,raw:string):WordGame{
 if(state.status!=='playing')return state;
 const word=raw.trim().toUpperCase();if(!allowed.has(word))throw Error('Not in the original word list.');
 const guesses=[...state.guesses,{word,result:evaluateWord(word,state.answer)}];
 return {...state,guesses,status:word===state.answer?'won':guesses.length===6?'lost':'playing'};
}
const code=(result:LetterResult[])=>result.reduce((v,r)=>v*3+(r==='correct'?2:r==='present'?1:0),0);
export function candidateWords(guesses:readonly WordGuess[]){
 return WORDLE_ANSWERS.filter(answer=>guesses.every(g=>code(evaluateWord(g.word,answer))===code(g.result)));
}
export function wordSuggestions(candidates:readonly string[],guesses:readonly string[]=candidates,limit=8){
 if(!candidates.length)return [];
 if(candidates.length<=2)return candidates.map(word=>({word,bits:candidates.length===2?1:0}));
 const coded=new Map([...new Set([...candidates,...guesses])].map(word=>[word,Array.from(word,c=>c.charCodeAt(0)-65)]));
 const counts=new Int16Array(26),buckets=new Int32Array(243),powers=[81,27,9,3,1];
 function pattern(g:number[],a:number[]){
  counts.fill(0);let result=0;
  for(let i=0;i<5;i++)if(g[i]===a[i])result+=2*powers[i]!;else counts[a[i]!]=counts[a[i]!]!+1;
  for(let i=0;i<5;i++)if(g[i]!==a[i]&&counts[g[i]!]!>0){counts[g[i]!]=counts[g[i]!]!-1;result+=powers[i]!;}
  return result;
 }
 const current=new Set(candidates);
 return guesses.map(word=>{
  buckets.fill(0);for(const candidate of candidates){const p=pattern(coded.get(word)!,coded.get(candidate)!);buckets[p]=buckets[p]!+1;}
  let bits=0;for(const n of buckets)if(n){const p=n/candidates.length;bits-=p*Math.log2(p);}
  return {word,bits};
 }).sort((a,b)=>b.bits-a.bits||Number(current.has(b.word))-Number(current.has(a.word))||a.word.localeCompare(b.word)).slice(0,limit);
}
export const allWordAnswers=WORDLE_ANSWERS;
export type WordGuessRating='Correct!'|'Forced'|'Best'|'Great'|'Good'|'OK'|'Weak';
export function wordGuessRating(bits:number,bestBits:number,correct:boolean):WordGuessRating{
 if(correct)return 'Correct!';
 if(bestBits<=0.0001)return 'Forced';
 const ratio=bits/bestBits;
 return ratio>=.97?'Best':ratio>=.8?'Great':ratio>=.55?'Good':ratio>=.3?'OK':'Weak';
}
export function wordEntropy(guess:string,candidates:readonly string[]){
 if(!candidates.length)return 0;
 const counts=new Int32Array(243);
 for(const answer of candidates){const pattern=code(evaluateWord(guess,answer));counts[pattern]=counts[pattern]!+1;}
 let bits=0;for(const count of counts)if(count){const p=count/candidates.length;bits-=p*Math.log2(p);}
 return bits;
}
type Suggestion={word:string;bits:number};
type Review={word:string;bits:number;bestBits:number;rating:WordGuessRating;before:number;after:number};
type BotAnalysis={candidates:string[];suggestions:Suggestion[];reviews:Review[]};
let openingSuggestions:Suggestion[]|null=null;
/** Review guesses against candidates BEFORE each attempt, never the answer
 * revealed afterward. The original opening ranking is reused across games. */
export function wordleBotAnalysis(guesses:readonly WordGuess[],answers:readonly string[]=allWordAnswers,guessPool:readonly string[]=allWordAnswers):BotAnalysis{
 let candidates=[...answers];
 const reviews:Review[]=[];
 function suggestionsFor(words:string[]){
  if(answers===allWordAnswers&&guessPool===allWordAnswers&&words.length===allWordAnswers.length){
   openingSuggestions??=wordSuggestions(words,guessPool);
   return openingSuggestions;
  }
  return wordSuggestions(words,guessPool);
 }
 for(const guess of guesses){
  const before=candidates.length,bestBits=suggestionsFor(candidates)[0]?.bits??0,bits=wordEntropy(guess.word,candidates),target=code(guess.result);
  candidates=candidates.filter(answer=>code(evaluateWord(guess.word,answer))===target);
  reviews.push({word:guess.word,bits,bestBits,before,after:candidates.length,rating:wordGuessRating(bits,bestBits,guess.result.every(result=>result==='correct'))});
 }
 return {candidates,suggestions:suggestionsFor(candidates),reviews};
}
export type ConnectionsGame={puzzle:number;tiles:string[];solved:number[];mistakes:number;status:'playing'|'won'|'lost'};
export function startConnections(random:Random=Math.random):ConnectionsGame{
 const puzzle=Math.floor(random()*CONNECTIONS_PUZZLES.length);
 return {puzzle,tiles:shuffle(CONNECTIONS_PUZZLES[puzzle]!.groups.flatMap(g=>g.words),random),solved:[],mistakes:0,status:'playing'};
}
export function connectionGroups(state:ConnectionsGame){return CONNECTIONS_PUZZLES[state.puzzle]!.groups;}
export function submitConnections(state:ConnectionsGame,selected:readonly string[]):ConnectionsGame{
 if(state.status!=='playing'||selected.length!==4||new Set(selected).size!==4||selected.some(s=>!state.tiles.includes(s)))return state;
 const group=connectionGroups(state).findIndex(g=>selected.every(w=>g.words.includes(w)));
 if(group>=0){const solved=[...state.solved,group];return {...state,tiles:state.tiles.filter(w=>!selected.includes(w)),solved,status:solved.length===4?'won':'playing'};}
 const mistakes=state.mistakes+1;return {...state,mistakes,status:mistakes>=4?'lost':'playing'};
}
type Clue={word:string;clue:string};
export type CrossDirection='across'|'down';
export type CrossWord=Clue&{row:number;col:number;dir:CrossDirection;number:number};
export type Crossword={words:CrossWord[];solution:Map<string,string>;width:number;height:number};
export const cellKey=(r:number,c:number)=>r+','+c;
export function crossCells(word:CrossWord){return Array.from({length:word.word.length},(_,i)=>cellKey(word.row+(word.dir==='down'?i:0),word.col+(word.dir==='across'?i:0)));}
export function generateCrossword(random:Random=Math.random):Crossword|null{
 for(let attempt=0;attempt<40;attempt++){
  const pool=shuffle(CROSSWORD_BANK,random).slice(0,34).sort((a,b)=>b.word.length-a.word.length);
  const cells=new Map<string,string>(),occupied={across:new Set<string>(),down:new Set<string>()},placed:CrossWord[]=[];
  let minR=0,maxR=0,minC=0,maxC=0;
  function canPlace(word:string,row:number,col:number,dir:CrossDirection){
   const dr=Number(dir==='down'),dc=Number(dir==='across');
   if(cells.has(cellKey(row-dr,col-dc))||cells.has(cellKey(row+dr*word.length,col+dc*word.length)))return false;
   let crossed=false;
   for(let i=0;i<word.length;i++){
    const r=row+dr*i,c=col+dc*i,existing=cells.get(cellKey(r,c));
    if(existing!==undefined){if(existing!==word[i]||occupied[dir].has(cellKey(r,c)))return false;crossed=true;}
    else if(cells.has(cellKey(r-dc,c-dr))||cells.has(cellKey(r+dc,c+dr)))return false;
   }
   return crossed;
  }
  function span(row:number,col:number,dir:CrossDirection,length:number){const endR=row+Number(dir==='down')*(length-1),endC=col+Number(dir==='across')*(length-1);return {minR:Math.min(minR,row,endR),maxR:Math.max(maxR,row,endR),minC:Math.min(minC,col,endC),maxC:Math.max(maxC,col,endC)};}
  function place(entry:Clue,row:number,col:number,dir:CrossDirection){const word={...entry,row,col,dir,number:0};crossCells(word).forEach((key,i)=>{cells.set(key,entry.word[i]!);occupied[dir].add(key);});const next=span(row,col,dir,entry.word.length);({minR,maxR,minC,maxC}=next);placed.push(word);}
  place(pool[0]!,0,0,'across');let remaining=pool.slice(1),progress=true;
  while(progress&&placed.length<14){progress=false;
   for(let wi=0;wi<remaining.length&&placed.length<14;wi++){
    const entry=remaining[wi]!;let best:{row:number;col:number;dir:CrossDirection;growth:number}|null=null;
    for(const p of placed)for(let pi=0;pi<p.word.length;pi++)for(let wj=0;wj<entry.word.length;wj++){
     if(p.word[pi]!==entry.word[wj])continue;
     const dir=p.dir==='across'?'down':'across',row=p.dir==='across'?p.row-wj:p.row+pi,col=p.dir==='across'?p.col+pi:p.col-wj;
     if(!canPlace(entry.word,row,col,dir))continue;
     const s=span(row,col,dir,entry.word.length);if(s.maxR-s.minR>15||s.maxC-s.minC>15)continue;
     const growth=s.maxR-s.minR+s.maxC-s.minC-(maxR-minR+maxC-minC);
     if(!best||growth<best.growth)best={row,col,dir,growth};
    }
    if(best){place(entry,best.row,best.col,best.dir);remaining.splice(wi--,1);progress=true;}
   }
  }
  if(placed.length<9)continue;
  const words=placed.map(w=>({...w,row:w.row-minR,col:w.col-minC})).sort((a,b)=>a.row-b.row||a.col-b.col);
  const starts=new Map<string,number>();const solution=new Map<string,string>();
  for(const word of words){const k=cellKey(word.row,word.col);if(!starts.has(k))starts.set(k,starts.size+1);word.number=starts.get(k)!;crossCells(word).forEach((key,i)=>solution.set(key,word.word[i]!));}
  return {words,solution,width:maxC-minC+1,height:maxR-minR+1};
 }
 return null;
}
