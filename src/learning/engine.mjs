// StudyLC / StudyJC deterministic adaptive learning engine.
// Provisional mathematical models, not calibrated grade predictions or FSRS.
// Kept as a dependency-free factory so the legacy build can embed this exact source.
export function createLearningEngine() {
  // Version 1 defaults are engineering hypotheses, not validated effect estimates.
  const VERSION = 1, DAY = 86400000, MINUTE = 60000;
  const finite = (n, name) => { if (typeof n !== 'number' || !Number.isFinite(n)) throw new TypeError(name + ' must be finite'); return n; };
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, finite(n, 'value')));
  const unit = (n, name = 'probability') => { finite(n, name); if (n < 0 || n > 1) throw new RangeError(name + ' must be in [0,1]'); return n; };
  const positive = (n, name) => { finite(n, name); if (n <= 0) throw new RangeError(name + ' must be positive'); return n; };
  const sigmoid = z => 1 / (1 + Math.exp(-finite(z, 'logit')));
  const logit = p => { const x = clamp(unit(p), .02, .98); return Math.log(x / (1 - x)); };
  const lookup = (table, key, name) => { if (!Object.hasOwn(table, key)) throw new RangeError('Unknown ' + name + ': ' + key); return table[key]; };
  const ASSISTANCE = Object.freeze({none:1, conceptual:.65, structural:.45, workedStep:.25, revealed:0, unknown:0});
  const NOVELTY = Object.freeze({unseen:1, newContext:.90, newValues:.75, paraphrase:.65, identical:.45, unknown:.45});
  const RELIABILITY = Object.freeze({deterministic:1, teacher:1, auditedAI:.85, unvalidatedAI:.50, self:.60, disputed:0, unknown:0});
  const FORMATS = Object.freeze({trueFalse:[.50,.05], mcq:[.25,.08], cued:[.12,.08], recall:[.03,.10], numerical:[.03,.12], explanation:[.05,.12], application:[.02,.15]});
  const TRANSITION = Object.freeze({retrieval:.08, problem:.10, explanation:.03, repair:.07, workedExample:.08, reveal:.01, skip:0, none:0});
  const HALF_LIFE = Object.freeze({vocabulary:3, definition:5, formula:5, fact:4, concept:7, procedure:6, list:3});
  const RETENTION = Object.freeze({peripheral:[.82,.88], fact:[.88,.92], vocabulary:[.88,.92], definition:[.90,.94], formula:[.90,.94], prerequisite:[.92,.95]});
  const PROPAGATE = [[1,0,0,0,0,0],[.5,1,.1,0,0,0],[.3,.6,1,.1,0,0],[.2,.4,.6,1,.1,0],[.2,.4,.6,.6,1,.1],[.2,.4,.6,.6,.8,1]];
  function academicScore(components, penalty = 0) {
    if (!Array.isArray(components) || !components.length) throw new TypeError('components required');
    let awarded = 0, max = 0;
    for (const c of components) { max += positive(c.max, 'maximum marks'); awarded += c.max * unit(c.score, 'component score'); }
    if (finite(penalty, 'penalty') < 0) throw new RangeError('penalty must be nonnegative');
    return clamp((awarded - penalty) / max);
  }
  function exposureWeight(minutes) {
    if (minutes === null || minutes === undefined) return .40; // unknown history is not proof of independence
    if (minutes === Infinity) return 1; // caller has verified first exposure
    finite(minutes, 'elapsed minutes');
    if (minutes < 0) throw new RangeError('elapsed minutes must be nonnegative');
    return minutes < 5 ? .05 : minutes < 30 ? .15 : minutes < 1440 ? .40 : minutes < 4320 ? .75 : 1;
  }
  function evidenceWeight({reliability = 'unknown', assistance = 'unknown', novelty = 'unknown', elapsedMinutes = null, directness = 1}) {
    return lookup(RELIABILITY,reliability,'reliability') * lookup(ASSISTANCE,assistance,'assistance') * lookup(NOVELTY,novelty,'novelty') * exposureWeight(elapsedMinutes) * unit(directness,'directness');
  }
  function memoryRecall(halfLife, elapsedDays) {
    positive(halfLife,'half-life'); finite(elapsedDays,'elapsed days');
    if (elapsedDays < 0) throw new RangeError('elapsed days must be nonnegative');
    return 2 ** (-elapsedDays / halfLife);
  }
  function reviewInterval(halfLife, target) {
    positive(halfLife,'half-life'); unit(target,'target retention');
    if (target <= 0 || target >= 1) throw new RangeError('target retention must be strictly between 0 and 1');
    return -halfLife * Math.log2(target);
  }
  function desiredRetention(type = 'fact', daysToExam = Infinity) {
    return lookup(RETENTION,type,'retention type')[daysToExam <= 30 ? 1 : 0];
  }
  function emptyMemory() { return {halfLife:null,lastSuccessAt:null,dueAt:null,needsRelearning:false}; }
  function currentRecall(memory, at) {
    finite(at,'timestamp');
    if (!memory || memory.halfLife === null || memory.lastSuccessAt === null) return null;
    return memoryRecall(memory.halfLife, Math.max(0,at-memory.lastSuccessAt)/DAY);
  }
  // Prototype half-life model only. Never run this and FSRS as competing production schedulers.
  function reviewMemory(memory = emptyMemory(), {at, outcome, independent = false, kind = 'none', type = 'fact', target = .88, reliability = 1, minimumDelayDays = 1}) {
    finite(at,'timestamp'); unit(reliability,'review reliability'); reviewInterval(1,target);
    if (!independent || reliability === 0 || !['recall','self'].includes(kind)) return {...memory};
    if (!['success','partial','minor','failure','typo'].includes(outcome)) throw new RangeError('Unknown memory outcome');
    if (memory.lastSuccessAt !== null && at < memory.lastSuccessAt) return {...memory};
    if (outcome === 'typo') return {...memory}; // do not infer a lapse or refresh recall from a typo
    if (outcome !== 'success') {
      const multiplier = {failure:.4,partial:.6,minor:.8}[outcome];
      const halfLife = memory.halfLife === null ? null : clamp(memory.halfLife * (1 - reliability * (1 - multiplier)),.25,3650);
      return {...memory,halfLife,needsRelearning:true,dueAt:at + (outcome === 'failure' ? 5 : 15)*MINUTE};
    }
    const r = currentRecall(memory,at);
    const fresh = memory.halfLife === null || memory.lastSuccessAt === null;
    const halfLife = fresh ? lookup(HALF_LIFE,type,'memory type') :
      clamp(memory.halfLife * (1 + 2.5 * reliability * (1 - r) ** .7),.25,3650);
    const interval = reviewInterval(halfLife,target);
    const delay = fresh || memory.needsRelearning ? Math.max(minimumDelayDays,interval) : Math.max(.25,interval);
    return {halfLife,lastSuccessAt:at,needsRelearning:false,dueAt:at+delay*DAY};
  }
  function masteryUpdate(prior, score, weight, format = 'recall') {
    unit(prior,'prior mastery'); unit(score,'score'); unit(weight,'evidence weight');
    if (weight === 0) return prior;
    const [g,s] = lookup(FORMATS,format,'format');
    const likelihood = score*Math.log((1-s)/g)+(1-score)*Math.log(s/(1-g));
    // Cap stored probabilities away from 0/1 to permit correction from later evidence.
    return clamp(sigmoid(logit(prior)+weight*likelihood),.02,.98);
  }
  const learningTransition = (prior, activity, remaining = .20) => {
    unit(prior); unit(remaining,'remaining transition');
    const used = Math.min(remaining,lookup(TRANSITION,activity,'activity'));
    return {mastery:clamp(prior+(1-prior)*used,.02,.98),used};
  };
  const uncertainty = effectiveN => 1/Math.sqrt(1+Math.max(0,finite(effectiveN,'effective observations')));
  const transferPrior = () => ({alpha:1,beta:1});
  function transferUpdate(prior, score, weight) {
    positive(prior.alpha,'alpha'); positive(prior.beta,'beta'); unit(score,'score'); unit(weight,'weight');
    return {alpha:prior.alpha+weight*score,beta:prior.beta+weight*(1-score)};
  }
  const transferEstimate = state => positive(state.alpha,'alpha')/(state.alpha+positive(state.beta,'beta'));
  const transferGap = (recall, exam) => Math.max(0,unit(recall)-unit(exam));
  function propagationWeight(from,to,directlyDemonstrated) {
    if (!Number.isInteger(from)||!Number.isInteger(to)||from<0||from>5||to<0||to>5) throw new RangeError('transfer level must be 0..5');
    return directlyDemonstrated ? PROPAGATE[from][to] : 0;
  }
  function aggregateMastery(skills) {
    if (!Array.isArray(skills)||!skills.length) throw new TypeError('skills required');
    let sum=0, w=0, min=1;
    for (const s of skills) { const m=unit(s.mastery), k=unit(s.weight); if(k===0)continue; sum+=m*k;w+=k;min=Math.min(min,m); }
    return .6*min+.4*sum/positive(w,'sum of skill weights');
  }
  function successProbability(mastery, difficulty, {discrimination=1,guess=.03,slip=.10}={}) {
    unit(guess); unit(slip); if(guess+slip>=1)throw new RangeError('guess + slip must be <1');
    return guess+(1-guess-slip)*sigmoid(positive(discrimination,'discrimination')*(logit(mastery)-finite(difficulty,'difficulty')));
  }
  function idealDifficulty(mastery,target,{discrimination=1,guess=.03,slip=.10}={}) {
    unit(guess);unit(slip);unit(target);if(target<=guess||target>=1-slip)throw new RangeError('target outside attainable range');
    return logit(mastery)-Math.log((target-guess)/(1-slip-target))/positive(discrimination,'discrimination');
  }
  function calibrateDifficulty(old,p,y,rate=.02) {
    return clamp(finite(old,'difficulty')+unit(rate,'learning rate')*(unit(p)-unit(y)),-6,6);
  }
  function prerequisiteReadiness(prerequisites) {
    if(!prerequisites.length)return 1;
    let sum=0,weight=0;
    for(const k of prerequisites){ const m=unit(k.mastery),w=unit(k.weight); if(w===0)continue;if(m===0)return 0;sum+=w*Math.log(m);weight+=w; }
    return Math.exp(sum/positive(weight,'prerequisite weights'));
  }
  const prerequisitePriority=(centrality,mastery)=>unit(centrality)*(1-unit(mastery));
  function centrality(values,p95) {
    positive(p95,'95th percentile');return clamp(values.reduce((a,b)=>a+unit(b),0)/p95);
  }
  function misconceptionUpdate(old,weight,observation) {
    unit(old);unit(weight);
    if(observation==='confirmed')return old+.35*weight*(1-old);
    if(observation==='disproved')return old*(1-.40*weight);
    return old;
  }
  const confidenceRisk=(confidence,score)=>unit(confidence)**2*(1-unit(score));
  function brier(observations) {
    if(!observations.length)return null;
    return observations.reduce((a,o)=>a+(unit(o.predicted)-unit(o.actual))**2,0)/observations.length;
  }
  function expectedTime(old,observed) {
    positive(observed,'observed seconds'); if(old==null)return observed;
    return Math.exp(.85*Math.log(positive(old,'previous time'))+.15*Math.log(observed));
  }
  const fluency=(score,budget,actual)=>unit(score)*Math.min(1,positive(budget,'budget')/positive(actual,'actual'));
  function historicalImportance(years, latestYear, prior, lambda=3) {
    unit(prior);positive(lambda,'prior weight');finite(latestYear,'latest year');
    let sum=lambda*prior,weight=lambda;
    for(const item of years) {
      if(item.comparable!==true)continue;
      finite(item.year,'year');if(item.year>latestYear)throw new RangeError('future exam year');
      const w=.85**(latestYear-item.year);sum+=w*unit(item.markShare);weight+=w;
    }
    return sum/weight;
  }
  const importance=(exam,centrality,curriculum)=>.55*unit(exam)+.25*unit(centrality)+.20*unit(curriculum);
  function questionQuality({correctness,rubric,alignment,difficulty,clarity,validAnswer,unambiguous}) {
    const score=.30*unit(correctness)+.25*unit(rubric)+.20*unit(alignment)+.15*unit(difficulty)+.10*unit(clarity);
    const decision=validAnswer!==true||unambiguous!==true?'reject':score<.65?'reject':score<.80?'revise':score<.90?'provisional':'eligible';
    return {score,decision};
  }
  const similarity=(structure,context,answer)=>.4*unit(structure)+.3*unit(context)+.3*unit(answer);
  function formatMix(mastery,eligible=['example','recognition','cued','recall','application','exam']) {
    unit(mastery);const row=mastery<.4?[.4,.3,.2,.1,0,0]:mastery<.7?[.15,.2,.25,.25,.1,.05]:mastery<.85?[.05,.05,.15,.3,.3,.15]:[0,0,.05,.15,.35,.45];
    const labels=['example','recognition','cued','recall','application','exam'];
    const entries=labels.map((format,i)=>({format,weight:eligible.includes(format)?row[i]:0})).filter(x=>eligible.includes(x.format));
    const total=entries.reduce((a,x)=>a+x.weight,0);
    return entries.map(x=>({format:x.format,probability:total?x.weight/total:1/entries.length}));
  }
  const interleaveProbability=mastery=>.15+.65*unit(mastery);
  const relatedness=(confusion,prerequisites,examCooccurrence)=>.45*unit(confusion)+.35*unit(prerequisites)+.20*unit(examCooccurrence);
  const fadeScaffolding=(current,result)=>clamp(unit(current)+(result==='twoSuccesses'?-.25:result==='repeatedFailure'?.25:0));
  const benefitKeys=['urgency','masteryGap','transferGap','misconception','prerequisite','uncertainty'];
  const phaseAnchors=[[3,[.20,.15,.40,.15,.08,.02]],[18,[.20,.15,.35,.15,.10,.05]],[75,[.25,.20,.25,.15,.10,.05]],[180,[.30,.25,.15,.10,.15,.05]]];
  function phaseWeights(days=Infinity) {
    if(days===Infinity||days>=180)return phaseAnchors[3][1].slice();
    finite(days,'days until exam');if(days<0)throw new RangeError('negative exam horizon');
    if(days<=3)return phaseAnchors[0][1].slice();
    for(let i=1;i<phaseAnchors.length;i++){
      const [hi,h]=phaseAnchors[i],[lo,l]=phaseAnchors[i-1];
      if(days<=hi){const f=(days-lo)/(hi-lo);return l.map((v,j)=>v+f*(h[j]-v));}
    }
    return phaseAnchors[3][1].slice();
  }
  function reviewUrgency(recall,target,due=false) {
    unit(target);if(target===0)throw new RangeError('target must be positive');
    if(recall==null)return due?.1:0; // unverified material is not known forgotten
    const gap=clamp((target-unit(recall))/target);
    // A due item at exactly target would otherwise have zero review priority.
    return due?Math.max(.10,gap):gap;
  }
  const difficultyFit=(p,target,sigma=.20)=>Math.exp(-((unit(p)-unit(target))**2)/(2*positive(sigma,'sigma')**2));
  function priority(candidate,days=Infinity) {
    if(candidate.eligible!==true)return null;
    const weights=phaseWeights(days);
    let b=0;
    for(let i=0;i<benefitKeys.length;i++){
      const k=benefitKeys[i];
      if(candidate.addresses?.includes(k))b+=weights[i]*unit(candidate[k]??0,k);
    }
    const minutes=finite(candidate.minutes,'minutes');if(minutes<0)throw new RangeError('negative minutes');
    return b*(.25+.75*unit(candidate.importance))*difficultyFit(candidate.predictedSuccess,candidate.targetSuccess)*unit(candidate.novelty)/(0.5+minutes)**.35;
  }
  function rankCandidates(candidates,minutes,days=Infinity) {
    finite(minutes,'available minutes');if(minutes<0)throw new RangeError('negative budget');
    return candidates.filter(c=>c.minutes<=minutes).map(c=>({...c,priority:priority(c,days)})).filter(c=>c.priority!==null&&c.priority>0).sort((a,b)=>b.priority-a.priority||String(a.id).localeCompare(String(b.id)));
  }
  const workloadRatio=(due,available)=>Math.max(0,finite(due,'due minutes'))/positive(available,'available minutes');
  const sustainableTime=(old,observed)=>.85*positive(old,'old habit')+.15*Math.max(0,finite(observed,'study time'));
  function newContentFits(existing,additional,budget14){return Math.max(0,finite(existing,'existing cost'))+Math.max(0,finite(additional,'new cost'))<=.85*positive(budget14,'budget');}
  const gradeGap=(target,current)=>clamp((unit(target)-unit(current))/.4);
  const examProximity=days=>Math.exp(-Math.max(0,finite(days,'days'))/45);
  const subjectPriority=(gap,urgency,proximity,weakness)=>.35*unit(gap)+.25*unit(urgency)+.25*unit(proximity)+.15*unit(weakness);
  function allocateSubjects(subjects,hours) {
    if(!subjects.length)return [];
    finite(hours,'hours');if(hours<0)throw new RangeError('negative hours');
    const sum=subjects.reduce((a,s)=>a+unit(s.priority),0);
    return subjects.map(s=>({id:s.id,hours:hours*(.30/subjects.length+.70*(sum?s.priority/sum:1/subjects.length))}));
  }
  function weightedPerformance(parts) {
    let n=0,d=0;
    for(const part of parts){const weight=positive(part.weight,'mark weight');if(part.predicted==null)return null;n+=weight*unit(part.predicted);d+=weight;}
    return d?n/d:null;
  }
  function crossEntropy(observations) {
    if(!observations.length)return null;
    return -observations.reduce((a,o)=>{const p=clamp(unit(o.predicted),1e-9,1-1e-9),y=unit(o.actual);return a+y*Math.log(p)+(1-y)*Math.log(1-p);},0)/observations.length;
  }
  const personalWeight=n=>Math.max(0,finite(n,'observations'))/(Math.max(0,n)+500);
  function initialState() {
    return {version:VERSION,mastery:.5,effectiveN:0,uncertainty:1,memory:emptyMemory(),transfer:Array.from({length:6},transferPrior),misconceptions:{},lastAt:null,lastExposureAt:null,lastSessionId:null,sessionTransitionUsed:0,seenEventIds:[]};
  }
  // A pure objective-level event reducer. All event IDs and timestamps come from the caller.
  // Never confuse question-level evidence with validated cross-question skill mappings.
  function applyEvent(prior,event) {
    const state=prior||initialState();
    if(state.version!==VERSION)throw new RangeError('unsupported engine version');
    if(typeof event.id!=='string'||!event.id||typeof event.sessionId!=='string'||!event.sessionId)throw new TypeError('event and session IDs required');
    finite(event.at,'event timestamp');
    if(state.seenEventIds.includes(event.id)||state.lastAt!==null&&event.at<state.lastAt)return state;
    const next={...state,lastAt:event.at,lastSessionId:event.sessionId,seenEventIds:[...state.seenEventIds,event.id].slice(-128),sessionTransitionUsed:state.lastSessionId===event.sessionId?state.sessionTransitionUsed:0};
    if(['skip','abandon','missedDay','hint'].includes(event.action))return next;
    if(event.action==='reveal'||event.action==='exposure') {
      next.lastExposureAt=event.at;
      return next; // no unaided recall or mastery evidence
    }
    if(event.action!=='answer')throw new RangeError('unknown learning action');
    const score=unit(event.score,'first-answer score');
    const elapsed=event.verifiedFirstExposure===true&&state.lastExposureAt===null?Infinity:state.lastExposureAt===null?null:Math.max(0,(event.at-state.lastExposureAt)/MINUTE);
    const independent=event.independent===true&&event.assistance==='none';
    const weight=independent?evidenceWeight({reliability:event.reliability,assistance:event.assistance,novelty:event.novelty,elapsedMinutes:elapsed,directness:event.directness??1}):0;
    if(weight>0){
      next.mastery=masteryUpdate(state.mastery,score,weight,event.format);
      next.effectiveN=state.effectiveN+weight;next.uncertainty=uncertainty(next.effectiveN);
      if(Number.isInteger(event.transferLevel)&&event.transferLevel>=0&&event.transferLevel<=5&&event.directlyDemonstrated===true){
        next.transfer=state.transfer.slice();
        next.transfer[event.transferLevel]=transferUpdate(state.transfer[event.transferLevel],score,weight);
      }
      if(event.misconception&&typeof event.misconception.id==='string'&&['confirmed','disproved'].includes(event.misconception.observation)){
        const key=event.misconception.id;
        // Object.fromEntries prevents special keys such as __proto__ becoming setters.
        const old=Object.hasOwn(state.misconceptions,key)?state.misconceptions[key]:0;
        next.misconceptions=Object.fromEntries([...Object.entries(state.misconceptions),[key,misconceptionUpdate(old,weight,event.misconception.observation)]]);
      }
    }
    if(independent&&event.memoryKind==='recall'&&event.memoryVerified===true&&lookup(RELIABILITY,event.reliability,'reliability')>0) {
      const outcome=score>=.85?'success':score>=.65?'minor':score>=.50?'partial':'failure';
      next.memory=reviewMemory(state.memory,{at:event.at,outcome,independent:true,kind:'recall',type:event.memoryType||'fact',target:event.retentionTarget??.88,reliability:lookup(RELIABILITY,event.reliability,'reliability')});
    }
    if(event.feedbackDelivered===true&&event.activity&&event.activity!=='none'&&weight>0) {
      const t=learningTransition(next.mastery,event.activity,Math.max(0,.20-next.sessionTransitionUsed));
      next.mastery=t.mastery;next.sessionTransitionUsed+=t.used;
    }
    next.lastExposureAt=event.at;
    return next;
  }
  return Object.freeze({VERSION,DAY,MINUTE,academicScore,exposureWeight,evidenceWeight,memoryRecall,reviewInterval,desiredRetention,emptyMemory,currentRecall,reviewMemory,masteryUpdate,learningTransition,uncertainty,transferPrior,transferUpdate,transferEstimate,transferGap,propagationWeight,aggregateMastery,successProbability,idealDifficulty,calibrateDifficulty,prerequisiteReadiness,prerequisitePriority,centrality,misconceptionUpdate,confidenceRisk,brier,expectedTime,fluency,historicalImportance,importance,questionQuality,similarity,formatMix,interleaveProbability,relatedness,fadeScaffolding,phaseWeights,reviewUrgency,difficultyFit,priority,rankCandidates,workloadRatio,sustainableTime,newContentFits,gradeGap,examProximity,subjectPriority,allocateSubjects,weightedPerformance,crossEntropy,personalWeight,initialState,applyEvent});
}

export const learningEngine = createLearningEngine();
