/** StudyLC/StudyJC shared learning mathematics. V1 parameters are provisional engineering defaults. */
export const ENGINE_VERSION=1;
export const DAY=86_400_000;
export const MINUTE=60_000;
const finite=(value:number,name:string)=>{if(!Number.isFinite(value))throw new RangeError(name+' must be finite');return value;};
export const unit=(value:number)=>{if(finite(value,'probability')<0||value>1)throw new RangeError('Probability must be in [0,1]');return value;};
const positive=(value:number,name:string)=>{if(finite(value,name)<=0)throw new RangeError(name+' must be positive');return value;};
const clamp=(value:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,finite(value,'value')));
const logistic=(x:number)=>1/(1+Math.exp(-x));
const logit=(p:number)=>{const x=clamp(unit(p),.02,.98);return Math.log(x/(1-x));};

export const RELIABILITY={deterministic:1,teacher:1,auditedAI:.85,unvalidatedAI:.5,self:.6,unknown:0,disputed:0} as const;
export type Reliability=keyof typeof RELIABILITY;
const ASSISTANCE={none:1,conceptual:.65,structural:.45,workedStep:.25,revealed:0,unknown:0} as const;
export type Assistance=keyof typeof ASSISTANCE;
const NOVELTY={unseen:1,newContext:.9,newValues:.75,paraphrase:.65,identical:.45,unknown:.45} as const;
export type Novelty=keyof typeof NOVELTY;
const FORMATS={trueFalse:[.5,.05],mcq:[.25,.08],cued:[.12,.08],recall:[.03,.10],numerical:[.03,.12],explanation:[.05,.12],application:[.02,.15]} as const;
export type QuestionFormat=keyof typeof FORMATS;
const TRANSITIONS={retrieval:.08,problem:.10,explanation:.03,repair:.07,workedExample:.08,reveal:.01,skip:0,none:0} as const;
export type LearningActivity=keyof typeof TRANSITIONS;
export function academicScore(parts:readonly {max:number;score:number}[],penalty=0){
 if(finite(penalty,'penalty')<0)throw new RangeError('Negative penalty');
 const sum=parts.reduce((a,p)=>({max:a.max+positive(p.max,'marks'),earned:a.earned+p.max*unit(p.score)}),{max:0,earned:0});
 return clamp((sum.earned-penalty)/positive(sum.max,'total marks'));
}
export function exposureWeight(minutes:number|null){
 if(minutes===null)return .4;
 if(minutes===Infinity)return 1;
 if(finite(minutes,'elapsed minutes')<0)throw new RangeError('Negative elapsed time');
 return minutes<5?.05:minutes<30?.15:minutes<1440?.4:minutes<4320?.75:1;
}
export function evidenceWeight(input:{reliability:Reliability;assistance:Assistance;novelty:Novelty;elapsedMinutes:number|null;directness?:number}){
 return RELIABILITY[input.reliability]*ASSISTANCE[input.assistance]*NOVELTY[input.novelty]*exposureWeight(input.elapsedMinutes)*unit(input.directness??1);
}

/** Prototype half-life model, deliberately not a replacement for the existing scheduler or FSRS. */
export type MemoryType='vocabulary'|'definition'|'formula'|'fact'|'concept'|'procedure'|'list';
const INITIAL_HALF_LIFE:Record<MemoryType,number>={vocabulary:3,definition:5,formula:5,fact:4,concept:7,procedure:6,list:3};
const RETENTION={peripheral:[.82,.88],fact:[.88,.92],vocabulary:[.88,.92],definition:[.90,.94],formula:[.90,.94],prerequisite:[.92,.95]} as const;
export type RetentionType=keyof typeof RETENTION;
export type MemoryState={halfLife:number|null;lastSuccessAt:number|null;dueAt:number|null;needsRelearning:boolean};
export const emptyMemory=():MemoryState=>({halfLife:null,lastSuccessAt:null,dueAt:null,needsRelearning:false});
export function memoryRecall(halfLife:number,days:number){
 if(finite(days,'elapsed days')<0)throw new RangeError('Negative elapsed time');
 return 2**(-days/positive(halfLife,'half-life'));
}
export function reviewInterval(halfLife:number,target:number){
 if(unit(target)===0||target===1)throw new RangeError('Target must be strictly between zero and one');
 return -positive(halfLife,'half-life')*Math.log2(target);
}
export const desiredRetention=(type:RetentionType='fact',daysToExam=Infinity)=>RETENTION[type][daysToExam<=30?1:0];
export function currentRecall(state:MemoryState,at:number){
 finite(at,'timestamp');
 return state.halfLife===null||state.lastSuccessAt===null?null:memoryRecall(state.halfLife,Math.max(0,at-state.lastSuccessAt)/DAY);
}
export function reviewMemory(state:MemoryState,input:{at:number;outcome:'success'|'minor'|'partial'|'failure'|'typo';independent:boolean;kind:'recall'|'self'|'recognition'|'none';type:MemoryType;target:number;reliability:number}):MemoryState{
 const {at,outcome,independent,kind,type,target,reliability}=input;
 finite(at,'timestamp');unit(reliability);reviewInterval(1,target);
 if(!independent||!reliability||kind==='none'||kind==='recognition'||outcome==='typo'||state.lastSuccessAt!==null&&at<state.lastSuccessAt)return state;
 if(outcome!=='success'){
  const factor=outcome==='failure'?.4:outcome==='partial'?.6:.8;
  return {...state,halfLife:state.halfLife===null?null:clamp(state.halfLife*(1-reliability*(1-factor)),.25,3650),dueAt:at+(outcome==='failure'?5:15)*MINUTE,needsRelearning:true};
 }
 const r=currentRecall(state,at),fresh=state.halfLife===null||r===null;
 const halfLife=fresh?INITIAL_HALF_LIFE[type]:clamp(state.halfLife!*(1+2.5*reliability*(1-r)**.7),.25,3650);
 const days=Math.max(fresh||state.needsRelearning?1:.25,reviewInterval(halfLife,target));
 return {halfLife,lastSuccessAt:at,dueAt:at+days*DAY,needsRelearning:false};
}
export function masteryUpdate(prior:number,score:number,weight:number,format:QuestionFormat,chanceGuess?:number){
 unit(prior);unit(score);unit(weight);
 if(!weight)return prior;
 const [defaultGuess,s]=FORMATS[format],g=chanceGuess===undefined?defaultGuess:unit(chanceGuess);
 if(g<=0||g+s>=1)throw new RangeError('Guess and slip must leave a valid likelihood range');
 const ll=score*Math.log((1-s)/g)+(1-score)*Math.log(s/(1-g));
 return clamp(logistic(logit(prior)+weight*ll),.02,.98);
}
export function learningTransition(prior:number,activity:LearningActivity,remaining=.2){
 unit(prior);unit(remaining);
 const used=Math.min(remaining,TRANSITIONS[activity]);
 return {mastery:clamp(prior+(1-prior)*used,.02,.98),used};
}
export function uncertainty(effectiveN:number){return 1/Math.sqrt(1+Math.max(0,finite(effectiveN,'effective observations')));}
export type TransferState={alpha:number;beta:number};
export const transferPrior=():TransferState=>({alpha:1,beta:1});
export function transferUpdate(prior:TransferState,score:number,weight:number):TransferState{
 positive(prior.alpha,'alpha');positive(prior.beta,'beta');unit(score);unit(weight);
 return {alpha:prior.alpha+weight*score,beta:prior.beta+weight*(1-score)};
}
export const transferEstimate=(state:TransferState)=>positive(state.alpha,'alpha')/(state.alpha+positive(state.beta,'beta'));
export const transferGap=(recall:number,exam:number)=>Math.max(0,unit(recall)-unit(exam));
export type TransferLevel=0|1|2|3|4|5;
const PROPAGATION=[[1,.1,0,0,0,0],[.5,1,.1,0,0,0],[.3,.6,1,.1,0,0],[.2,.4,.6,1,.1,0],[.2,.4,.6,.6,1,.1],[.2,.4,.6,.6,.8,1]] as const;
export const propagationWeight=(from:TransferLevel,to:TransferLevel,demonstrated:boolean)=>demonstrated?PROPAGATION[from][to]:0;
export function aggregateMastery(skills:readonly {mastery:number;weight:number}[]){
 const rows=skills.filter(x=>unit(x.weight)>0);
 const w=rows.reduce((s,x)=>s+x.weight,0);
 return .6*Math.min(...rows.map(x=>unit(x.mastery)))+.4*rows.reduce((s,x)=>s+unit(x.mastery)*x.weight,0)/positive(w,'skill weights');
}
export type ItemParameters={discrimination?:number;guess?:number;slip?:number};
export function successProbability(mastery:number,difficulty:number,{discrimination=1,guess=.03,slip=.10}:ItemParameters={}){
 unit(guess);unit(slip);if(guess+slip>=1)throw new RangeError('Guess and slip must sum to less than one');
 return guess+(1-guess-slip)*logistic(positive(discrimination,'discrimination')*(logit(mastery)-finite(difficulty,'difficulty')));
}
export function idealDifficulty(mastery:number,target:number,{discrimination=1,guess=.03,slip=.10}:ItemParameters={}){
 unit(guess);unit(slip);unit(target);if(target<=guess||target>=1-slip)throw new RangeError('Target outside attainable range');
 return logit(mastery)-Math.log((target-guess)/(1-slip-target))/positive(discrimination,'discrimination');
}
export const calibrateDifficulty=(old:number,p:number,y:number,rate=.02)=>clamp(finite(old,'difficulty')+unit(rate)*(unit(p)-unit(y)),-6,6);
export function prerequisiteReadiness(rows:readonly {mastery:number;weight:number}[]){
 const valid=rows.filter(x=>unit(x.weight)>0);
 if(!valid.length)return 1;
 if(valid.some(x=>unit(x.mastery)===0))return 0;
 return Math.exp(valid.reduce((s,x)=>s+x.weight*Math.log(unit(x.mastery)),0)/valid.reduce((s,x)=>s+x.weight,0));
}
export const centrality=(values:readonly number[],p95:number)=>clamp(values.reduce((a,b)=>a+unit(b),0)/positive(p95,'95th percentile'));
export const prerequisitePriority=(centralityValue:number,mastery:number)=>unit(centralityValue)*(1-unit(mastery));
export function misconceptionUpdate(old:number,weight:number,observation:'confirmed'|'disproved'|'unrelated'){
 unit(old);unit(weight);
 return observation==='confirmed'?old+.35*weight*(1-old):observation==='disproved'?old*(1-.4*weight):old;
}
export const confidenceRisk=(confidence:number,score:number)=>unit(confidence)**2*(1-unit(score));
export type PredictionObservation={predicted:number;actual:number};
export const brier=(rows:readonly PredictionObservation[])=>rows.length?rows.reduce((s,x)=>s+(unit(x.predicted)-unit(x.actual))**2,0)/rows.length:null;
export function expectedTime(old:number|null,observed:number){
 positive(observed,'response seconds');
 return old===null?observed:Math.exp(.85*Math.log(positive(old,'previous response seconds'))+.15*Math.log(observed));
}
export const fluency=(score:number,budget:number,actual:number)=>unit(score)*Math.min(1,positive(budget,'budget')/positive(actual,'actual'));
export function historicalImportance(years:readonly {year:number;markShare:number;comparable:boolean}[],latestYear:number,prior:number,lambda=3){
 finite(latestYear,'year');positive(lambda,'prior weight');let n=lambda*unit(prior),d=lambda;
 for(const x of years){if(!x.comparable)continue;const age=latestYear-finite(x.year,'year');if(age<0)throw new RangeError('Future paper');const w=.85**age;n+=w*unit(x.markShare);d+=w;}
 return n/d;
}
export const educationalImportance=(exam:number,centralityValue:number,curriculum:number)=>.55*unit(exam)+.25*unit(centralityValue)+.2*unit(curriculum);
export function questionQuality(x:{correctness:number;rubric:number;alignment:number;difficulty:number;clarity:number;validAnswer:boolean;unambiguous:boolean}){
 const score=.3*unit(x.correctness)+.25*unit(x.rubric)+.2*unit(x.alignment)+.15*unit(x.difficulty)+.1*unit(x.clarity);
 const decision=!x.validAnswer||!x.unambiguous||score<.65?'reject':score<.8?'revise':score<.9?'provisional':'eligible';
 return {score,decision};
}
export const similarity=(structure:number,context:number,answer:number)=>.4*unit(structure)+.3*unit(context)+.3*unit(answer);
const FORMAT_ORDER=['example','recognition','cued','recall','application','exam'] as const;
export type PracticeFormat=typeof FORMAT_ORDER[number];
export function formatMix(mastery:number,eligible:readonly PracticeFormat[]=FORMAT_ORDER){
 unit(mastery);const row=mastery<.4?[.4,.3,.2,.1,0,0]:mastery<.7?[.15,.2,.25,.25,.1,.05]:mastery<.85?[.05,.05,.15,.3,.3,.15]:[0,0,.05,.15,.35,.45];
 const entries=FORMAT_ORDER.flatMap((format,i)=>eligible.includes(format)?[{format,weight:row[i]!}]:[]);
 const total=entries.reduce((s,x)=>s+x.weight,0);
 return entries.map(x=>({format:x.format,probability:total?x.weight/total:1/entries.length}));
}
export const interleaveProbability=(mastery:number)=>.15+.65*unit(mastery);
export const relatedness=(confusion:number,prerequisites:number,examCooccurrence:number)=>.45*unit(confusion)+.35*unit(prerequisites)+.2*unit(examCooccurrence);
export const fadeScaffolding=(current:number,outcome:'twoSuccesses'|'repeatedFailure'|'unchanged')=>clamp(unit(current)+(outcome==='twoSuccesses'?-.25:outcome==='repeatedFailure'?.25:0));
const BENEFITS=['urgency','masteryGap','transferGap','misconception','prerequisite','uncertainty'] as const;
export type Benefit=typeof BENEFITS[number];
const ANCHORS=[{days:3,weights:[.20,.15,.40,.15,.08,.02]},{days:18,weights:[.20,.15,.35,.15,.10,.05]},{days:75,weights:[.25,.20,.25,.15,.10,.05]},{days:180,weights:[.30,.25,.15,.10,.15,.05]}] as const;
export function phaseWeights(days=Infinity):readonly number[]{
 if(days===Infinity||days>=180)return [...ANCHORS[3].weights];
 if(finite(days,'days until exam')<0)throw new RangeError('Negative exam horizon');
 if(days<=3)return [...ANCHORS[0].weights];
 for(let i=1;i<ANCHORS.length;i++){const hi=ANCHORS[i]!,lo=ANCHORS[i-1]!;if(days<=hi.days){const f=(days-lo.days)/(hi.days-lo.days);return lo.weights.map((v,j)=>v+f*(hi.weights[j]!-v));}}
 return [...ANCHORS[3].weights];
}
export function reviewUrgency(recall:number|null,target:number,due=false){
 if(unit(target)===0)throw new RangeError('Target must be positive');
 const gap=recall===null?0:clamp((target-unit(recall))/target);
 return due?Math.max(.1,gap):gap;
}
export const difficultyFit=(p:number,target:number,sigma=.2)=>Math.exp(-((unit(p)-unit(target))**2)/(2*positive(sigma,'sigma')**2));
export type Candidate=Partial<Record<Benefit,number>>&{id:string;eligible:boolean;addresses:readonly Benefit[];importance:number;predictedSuccess:number;targetSuccess:number;novelty:number;minutes:number};
export function priority(candidate:Candidate,days=Infinity){
 if(!candidate.eligible)return null;
 const weights=phaseWeights(days);
 const b=BENEFITS.reduce((s,key,i)=>s+(candidate.addresses.includes(key)?weights[i]!*unit(candidate[key]??0):0),0);
 if(finite(candidate.minutes,'minutes')<0)throw new RangeError('Negative minutes');
 return b*(.25+.75*unit(candidate.importance))*difficultyFit(candidate.predictedSuccess,candidate.targetSuccess)*unit(candidate.novelty)/(.5+candidate.minutes)**.35;
}
export function rankCandidates(candidates:readonly Candidate[],minutes:number,days=Infinity){
 if(finite(minutes,'budget')<0)throw new RangeError('Negative budget');
 return candidates.flatMap(c=>{if(c.minutes>minutes)return [];const score=priority(c,days);return score===null||score<=0?[]:[{...c,priority:score}];}).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
export const workloadRatio=(due:number,available:number)=>Math.max(0,finite(due,'due minutes'))/positive(available,'available minutes');
export const sustainableTime=(old:number,observed:number)=>.85*positive(old,'previous budget')+.15*Math.max(0,finite(observed,'study time'));
export const newContentFits=(existing:number,additional:number,budget14:number)=>Math.max(0,finite(existing,'existing cost'))+Math.max(0,finite(additional,'new cost'))<=.85*positive(budget14,'budget');
export const gradeGap=(target:number,current:number)=>clamp((unit(target)-unit(current))/.4);
export const examProximity=(days:number)=>Math.exp(-Math.max(0,finite(days,'days'))/45);
export const subjectPriority=(gap:number,urgency:number,proximity:number,weakness:number)=>.35*unit(gap)+.25*unit(urgency)+.25*unit(proximity)+.15*unit(weakness);
export function allocateSubjects(subjects:readonly {id:string;priority:number}[],hours:number){
 if(finite(hours,'hours')<0)throw new RangeError('Negative hours');
 const sum=subjects.reduce((s,x)=>s+unit(x.priority),0);
 return subjects.map(x=>({id:x.id,hours:hours*(.3/subjects.length+.7*(sum?x.priority/sum:1/subjects.length))}));
}
export function weightedPerformance(parts:readonly {weight:number;predicted:number|null}[]){
 let n=0,d=0;
 for(const p of parts){const weight=positive(p.weight,'weight');if(p.predicted===null)return null;n+=weight*unit(p.predicted);d+=weight;}
 return d?n/d:null;
}
export function crossEntropy(rows:readonly PredictionObservation[]){
 return rows.length?-rows.reduce((s,x)=>{const p=clamp(unit(x.predicted),1e-9,1-1e-9),y=unit(x.actual);return s+y*Math.log(p)+(1-y)*Math.log(1-p);},0)/rows.length:null;
}
export const personalWeight=(n:number)=>Math.max(0,finite(n,'observations'))/(Math.max(0,n)+500);
