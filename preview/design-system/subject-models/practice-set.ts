function isArray(v:unknown):boolean{return Array.isArray(v);}
export type PracticeQuestion = {id:string;subject:string;level:string;topics:readonly string[];year:number|null;marks:number;minutes:number;origin:'sec'|'teacher'|'generated';metadataStatus:'verified'|'reviewed'|'unreviewed';usable:boolean;weak:boolean;previousMistake:boolean;alternativeGroup?:string};
export type PracticeConstraints = {questions:readonly PracticeQuestion[];subject:string;level:string;topics:readonly string[];years:readonly number[];maxQuestions:number;maxMarks:number;maxMinutes:number;preferWeak:boolean;preferMistakes:boolean;seed:number};
export function buildPracticeSet(input:PracticeConstraints){
 const {questions,subject,level,topics,years,maxQuestions,maxMarks,maxMinutes,preferWeak,preferMistakes,seed}=input;
 const validInt=(n:number,a:number,b:number)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 if(!isArray(questions)||questions.length>5000||!validInt(maxQuestions,1,100)||!validInt(maxMarks,1,2000)||!validInt(maxMinutes,1,600)||!validInt(seed,0,4294967295))throw RangeError("Invalid practice constraints");
 const ids=new Set();
 for(const q of questions){
  if(typeof q.id!=="string"||!q.id||ids.has(q.id)||!validInt(q.marks,1,2000)||!validInt(q.minutes,1,600)||!isArray(q.topics)||!["verified","reviewed","unreviewed"].includes(q.metadataStatus)||!["sec","teacher","generated"].includes(q.origin))throw RangeError("Invalid question metadata");
  ids.add(q.id);
 }
 let random=seed>>>0;
 const candidates=questions.filter(q=>q.subject===subject&&q.level===level&&q.usable&&q.metadataStatus!=="unreviewed"&&(!topics.length||q.topics.some(t=>topics.includes(t)))&&(!years.length||(q.year!==null&&years.includes(q.year)))).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(q=>{
  random=(Math.imul(random,1664525)+1013904223)>>>0;
  return {q,score:1+(preferWeak&&q.weak?2:0)+(preferMistakes&&q.previousMistake?3:0),tie:random};
 });
 // Bounded greedy selection with coverage preference. Never invent questions,
 // split a source question, or exceed user-specified hard limits.
 const selected:PracticeQuestion[]=[],covered=new Set<string>(),usedGroups=new Set<string>();
 let marks=0,minutes=0;
 while(selected.length<maxQuestions){
  const fit=candidates.filter(c=>!selected.some(q=>q.id===c.q.id)&&(!c.q.alternativeGroup||!usedGroups.has(c.q.alternativeGroup))&&marks+c.q.marks<=maxMarks&&minutes+c.q.minutes<=maxMinutes);
  if(!fit.length)break;
  const score=(c:typeof candidates[number])=>c.score+c.q.topics.filter(t=>(!topics.length||topics.includes(t))&&!covered.has(t)).length;
  fit.sort((a,b)=>score(b)-score(a)||a.tie-b.tie||(a.q.id<b.q.id?-1:1));
  const q=fit[0]!.q;selected.push(q);marks+=q.marks;minutes+=q.minutes;q.topics.forEach(t=>covered.add(t));if(q.alternativeGroup)usedGroups.add(q.alternativeGroup);
 }
 return {questionIds:selected.map(q=>q.id),marks,minutes,coveredTopics:[...covered].sort(),uncoveredTopics:[...new Set(topics)].filter(t=>!covered.has(t)),eligibleCount:candidates.length,unusedMarks:maxMarks-marks,unusedMinutes:maxMinutes-minutes,originCounts:{sec:selected.filter(q=>q.origin==="sec").length,teacher:selected.filter(q=>q.origin==="teacher").length,generated:selected.filter(q=>q.origin==="generated").length},notice:selected.length?"Suggested practice set, not an official paper; constraints are maxima.":"No eligible questions fit the supplied constraints."};
}