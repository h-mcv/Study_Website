import {type ExamPoints,examPointsLabel} from './exam-points-model';
export function ExamPointsSummary({result}:{result:ExamPoints}){
 return <section className="sl-card sl-stack" aria-label="Exam CAO points summary">
  <h3>CAO points</h3><strong>{examPointsLabel(result)}</strong>
  {result.status==='pending'?<p>{result.done}/{result.rows.length} results recorded. The total will be calculated when all results are entered.</p>:result.status==='review'?<p>Some results or subject identities need review. A complete CAO total cannot be calculated from non-LC or ambiguous grades.</p>:<p>Best {result.countedCount} subject results counted, using the site's existing points table. This is a study estimate, not an offer or eligibility decision.</p>}
  <div style={{overflowX:'auto'}}><table><thead><tr><th scope="col">Subject</th><th scope="col">Grade</th><th scope="col">Points</th><th scope="col">Counted</th></tr></thead><tbody>{result.rows.map((row,index)=><tr key={row.id+':'+index}><th scope="row">{row.name}</th><td>{row.grade||'—'}</td><td>{row.points??'—'}{row.bonus?' (+25 Maths bonus)':''}</td><td>{result.status==='ready'?(row.counted?'Yes':'No'):'—'}</td></tr>)}</tbody></table></div>
 </section>;
}
