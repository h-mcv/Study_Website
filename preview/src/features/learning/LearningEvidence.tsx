import {useMemo,useState} from 'react';
import {Button} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readObjectiveEvidence,recentQuestionNeed,type ObjectiveEvidence} from './evidence-projection';
import {recentEvidenceDimensions} from './evidence-dimensions';
import {readGuidedReviewBudget} from './guided-admission';
import {ReviewForecast} from './ReviewForecast';
import {readMemoryPreview} from './memory-preview';
import {readRecallPilotAudit} from './recall-pilot-audit';

type Group={key:string;label:string;recorded:number;modelled:number;due:number;practise:number;limited:number};
function groupEvidence(objectives:readonly ObjectiveEvidence[],now:number,needs:ReadonlyMap<string,number>){
 const groups=new Map<string,Group>();
 for(const o of objectives){
  const key=JSON.stringify(o.deckIds);
  const g=groups.get(key)??{key,label:o.label,recorded:0,modelled:0,due:0,practise:0,limited:0};
  g.recorded+=o.recorded;g.modelled+=o.observations;
  if(o.dueAt!==null&&o.dueAt<=now)g.due++;
  if((needs.get(o.id)??0)>0)g.practise++;
  if(!needs.has(o.id))g.limited++;
  groups.set(key,g);
 }
 return [...groups.values()].sort((a,b)=>b.due-a.due||b.practise-a.practise||a.label.localeCompare(b.label));
}

/** Native read-only view over the same opened account/backup snapshot. */
export function LearningEvidence({snapshot}:{snapshot:LegacyStudySnapshot}){
 const [refresh,setRefresh]=useState(0);
 const model=useMemo(()=>readObjectiveEvidence(snapshot,Date.now()),[snapshot,refresh]);
 const memory=useMemo(()=>model.status==='ready'?readMemoryPreview(snapshot,model.asOf,model):null,[snapshot,model]);
 const pilotAudit=useMemo(()=>model.status==='ready'?readRecallPilotAudit(snapshot,model.asOf):null,[snapshot,model]);
 if(model.status==='unavailable')return <section className="sl-card sl-stack" aria-label="Learning evidence"><h3>Learning evidence</h3><p role="status">There is no readable learning history for this study workspace. No ability or grade is inferred.</p></section>;
 const needs=recentQuestionNeed(model,model.asOf);
 const dimensions=recentEvidenceDimensions(model,model.asOf);
 const totals=model.objectives.reduce((a,o)=>({recorded:a.recorded+o.recorded,modelled:a.modelled+o.observations,due:a.due+Number(o.dueAt!==null&&o.dueAt<=model.asOf),limited:a.limited+Number(!needs.has(o.id))}),{recorded:0,modelled:0,due:0,limited:0});
 const ranked=model.objectives.filter(o=>o.dueAt!==null&&o.dueAt<=model.asOf&&(needs.get(o.id)??0)>0).sort((a,b)=>(needs.get(b.id)??0)-(needs.get(a.id)??0)||a.dueAt!-b.dueAt!||a.id.localeCompare(b.id));
 const nextGroups=[...new Map(ranked.map(o=>[JSON.stringify(o.deckIds),o.label]))].slice(0,4);
 const groups=groupEvidence(model.objectives,model.asOf,needs);
 return <section className="sl-card sl-stack" aria-label="Learning evidence">
  <h3>Learning evidence</h3>
  <p>See what your saved adaptive reviews can tell us about your learning. These are provisional question-level observations, not verified curriculum mastery or exam grades.</p>
  <div className="sl-grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))'}}>
   {([['Recorded question/session pairs',totals.recorded],['Recorded independent first responses',totals.modelled],['Known due questions',totals.due],['Questions with limited or no evidence',totals.limited]] as const).map(([label,value])=><div className="sl-card sl-stack" key={label}><span className="sl-help">{label}</span><strong className="sl-metric">{value}</strong></div>)}
  </div>
  {dimensions&&<section className="sl-card sl-stack" aria-label="Recent learning evidence by skill"><h4>What have you demonstrated recently?</h4><p>Latest accepted response per question in the past 30 days. These are separate observations, not percentages of the curriculum mastered.</p><div className="sl-table-scroll" role="region" aria-label="Recent performance by question purpose"><table className="sl-data-table"><thead><tr><th scope="col">Evidence type</th><th scope="col">Questions</th><th scope="col">Average recorded result</th><th scope="col">Marking origin</th></tr></thead><tbody>{dimensions.map(d=><tr key={d.id}><th scope="row">{d.label}</th><td>{d.questions}</td><td>{d.mean===null?'Not yet measured':Math.round(d.mean*100)+'%'}</td><td>{d.questions?d.matching+' matched · '+d.ai+' AI-estimated'+(d.unknown?' · '+d.unknown+' unclassified':''):'—'}</td></tr>)}</tbody></table></div><p className="sl-help">Delayed recall requires a known previous exposure at least 24 hours earlier. Matching a saved answer does not independently verify its correctness. Explanation and application scores concern the attempted questions only; they do not prove transfer to unseen questions. See Source question progress and Exam marking evidence for separate examination practice and original teacher marks. No overall mastery or predicted grade is calculated.</p></section>}
  {nextGroups.length>0?<div className="sl-card sl-stack"><h4>Suggested review areas</h4><p>These areas contain due questions with errors in their two latest accepted independent attempts within 30 days. Existing due dates remain unchanged.</p><ol>{nextGroups.map(([key,label])=><li key={key}>{label}</li>)}</ol><p className="sl-help">Open Flashcards and start your usual adaptive review. Questions without sufficient recent evidence remain eligible according to their saved dates.</p></div>:<p>{totals.due>0?'There are due reviews, but no recent repeated-attempt error signal. Use your normal adaptive review.':'No known due questions. This does not mean every topic is mastered.'}</p>}
  {groups.length>0&&<div className="sl-table-scroll" role="region" aria-label="Learning evidence by deck"><table className="sl-data-table"><caption>Recorded question evidence by deck or linked decks</caption><thead><tr><th scope="col">Area</th><th scope="col">Recorded pairs</th><th scope="col">Accepted responses</th><th scope="col">Due</th><th scope="col">Recent missed marks</th><th scope="col">Limited evidence</th></tr></thead><tbody>{groups.slice(0,200).map(g=><tr key={g.key}><th scope="row">{g.label}</th><td>{g.recorded}</td><td>{g.modelled}</td><td>{g.due}</td><td>{g.practise}</td><td>{g.limited}</td></tr>)}</tbody></table>{groups.length>200&&<p>Showing the first 200 areas.</p>}</div>}
  {model.historyStatus==='missing'&&<p>No saved review history is available yet.</p>}
  {model.unclassified>0&&<p>{model.unclassified} recorded question/session pairs lack marking provenance. They count as activity but are not independent assessment evidence.</p>}
  {model.ignored>0&&<p role="status">{model.ignored} records excluded due to invalid values, duplicates, changed questions or missing links.</p>}
  <p className="sl-help">Self-marking and same-session retries are not independent assessment evidence. A new accepted response requires at least 24 hours since the most recent recorded exposure. Generated questions remain provisional. No independent examination-transfer score is inferred.</p>
  {pilotAudit?.status==='ready'&&<section className="sl-card sl-stack" aria-label="Active experimental scheduling"><h4>Active experimental scheduling</h4><p>Actual saved and currently valid pilot records, separate from the historical simulation below. Timeline ordering is cued sequence practice.</p><div className="sl-table-scroll"><table className="sl-data-table"><caption>Current experimental scheduling by format</caption><thead><tr><th>Format</th><th>Opt-in</th><th>Current records</th><th>Due</th><th>Modelled responses</th><th>Ordinary retry dates</th></tr></thead><tbody>{pilotAudit.rows.map(r=><tr key={r.format}><th scope="row">{r.format==='list'?'List recall':r.format==='timeline'?'Timeline ordering':'Approved exact typed answers'}</th><td>{r.enabled?'Enabled':'Disabled'}</td><td>{r.currentStates}</td><td>{r.due}</td><td>{r.observations}</td><td>{r.retryDates}</td></tr>)}</tbody></table></div>{pilotAudit.unmatched>0&&<p>{pilotAudit.unmatched} saved pilot records are inactive, unmatched or stale. They have not been deleted or rescheduled.</p>}<p className="sl-help">Manage the independent opt-ins in Study Mode. These counts describe the saved scheduler state, not measured retention or mastery.</p></section>}
  {memory?.status==='ready'&&<section className="sl-card sl-stack" aria-label="Memory scheduler preview"><h4>FSRS memory scheduler preview</h4><p>Historical shadow comparison for classified free-recall responses only; it is not the active pilot or its exact scoring filter. This view does not change saved dates.</p><div className="sl-grid"><div><strong>{memory.rows.length}</strong><p>Modelled questions</p></div><div><strong>{memory.existingDue}</strong><p>Due under current schedule</p></div><div><strong>{memory.proposedDue}</strong><p>Due under experimental schedule</p></div></div>{memory.brier!==null&&<p className="sl-help">Pre-response prediction error (Brier): FSRS {memory.brier.toFixed(3)} · simple past-success baseline {memory.baselineBrier?.toFixed(3)??'unavailable'} · {memory.predictionCount} matched later responses. Lower is better. These are historical prediction comparisons, not evidence that changing a schedule improves learning.</p>}{memory.interrupted>0&&<p className="sl-help">{memory.interrupted} recall observations followed an intervening correction or other exposure that the model could not reconstruct. Those prediction intervals were excluded.</p>}{memory.stale>0&&<p className="sl-help">{memory.stale} question forecasts are withheld because a more recent exposure was not modelled. Saved review dates are unchanged.</p>}{memory.rows.length===0&&<p>More current classified recall responses are needed before comparing schedules.</p>}</section>}
  {memory?.status==='ready'&&<ReviewForecast rows={memory.rows} now={model.asOf} defaultBudget={readGuidedReviewBudget(snapshot.settings)}/>}
  <Button size="sm" variant="outline" onClick={()=>setRefresh(n=>n+1)}>Refresh learning evidence</Button>
 </section>;
}
