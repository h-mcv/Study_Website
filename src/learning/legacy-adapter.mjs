// Legacy Smart Test adapter; the source of truth for scheduling remains the existing queue.
export function createLegacyLearningAdapter(engine, mode='shadow') {
  if (!['off','shadow','priority'].includes(mode)) throw new Error('Invalid learning engine mode');
  const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
  function classify(q,dimension){
    if(q.type==='mcq')return {format:'mcq',level:0,memory:false};
    if(q.type==='definition')return {format:'recall',level:1,memory:true,memoryType:'definition'};
    if(q.type==='list')return {format:'recall',level:1,memory:true,memoryType:'list'};
    if(q.type==='timeline'||q.type==='diagram_label'||q.type==='diagram_identify')return {format:'cued',level:1,memory:false};
    if(dimension==='application')return {format:'application',level:2,memory:false};
    if(dimension==='understanding'||String(q.type).startsWith('diagram_'))return {format:'explanation',level:2,memory:false};
    return {format:'recall',level:1,memory:dimension==='recall',memoryType:'fact'};
  }
  function record(q,{id,sessionId,at,score,firstAttempt,dimension}) {
    if(mode==='off'||!q||!validScore(score))return;
    const c=classify(q,dimension), independent=firstAttempt===true;
    // Existing generated answers have not been independently audited. Even deterministic
    // choice matching does not verify that the generated answer key is correct.
    const event={id,sessionId,at,action:'answer',score,independent,
      assistance:independent?'none':'revealed',reliability:'unvalidatedAI',
      novelty:q.attempts===1?'unknown':'identical',format:c.format,transferLevel:c.level,
      directlyDemonstrated:independent,memoryKind:c.memory?'recall':'none',
      memoryVerified:c.memory,memoryType:c.memoryType,
      retentionTarget:c.memory?engine.desiredRetention(c.memoryType==='definition'?'definition':'fact'):.88};
    // The existing question record is the integration boundary. No raw answers, AI prompts
    // or student identifiers are duplicated. This is provisional objective-level evidence.
    const next=engine.applyEvent(q.learningEngineV1||null,event);
    q.learningEngineV1=next;
  }
  function compareDue(a,b,now) {
    const legacy=()=>Number(!!b.struggling)-Number(!!a.struggling)||(a.dueAt||0)-(b.dueAt||0);
    if(mode!=='priority'||!a.learningEngineV1||!b.learningEngineV1)return legacy();
    const priority=q=>{
      const s=q.learningEngineV1,c=classify(q,q.dimension);
      const target=c.level===2?.75:.85;
      const probability=engine.successProbability(s.mastery,0,c.format==='mcq'?{guess:.25,slip:.08}:{guess:.03,slip:.10});
      const due=Number(q.dueAt||0)<=now;
      const overdue=Math.min(1,Math.max(0,(now-Number(q.dueAt||now))/(14*engine.DAY)));
      const r=engine.currentRecall(s.memory,now);
      return engine.priority({id:q.id,eligible:true,addresses:['urgency','masteryGap','transferGap','uncertainty'],
        urgency:Math.max(overdue,engine.reviewUrgency(r,.88,due)),masteryGap:Math.max(0,.9-s.mastery),
        transferGap:c.level===2?Math.max(0,.85-engine.transferEstimate(s.transfer[2])):0,
        uncertainty:s.uncertainty,importance:.5,predictedSuccess:probability,targetSuccess:target,novelty:1,minutes:c.level===2?2:.5});
    };
    return priority(b)-priority(a)||legacy();
  }
  return Object.freeze({mode,record,compareDue});
}
