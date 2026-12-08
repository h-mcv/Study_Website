import { Checkbox, Button } from '../../ui/controls';
import { type DeckReviewSummary, type readReviewSummary } from './review-summary';
import '../../ui/tokens.css';

const dateLabel=(n:number)=>new Intl.DateTimeFormat('en-IE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Dublin'}).format(new Date(n));
export function ReviewOverview({summary,dueOnly,onFilter,onRefresh}:{summary:ReturnType<typeof readReviewSummary>;dueOnly:boolean;onFilter:(value:boolean)=>void;onRefresh:()=>void}){
 if(summary.status!=='ready')return <p role="status">Saved review overview is {summary.status==='missing'?'not recorded':'unavailable'}. No review schedule is inferred.</p>;
 const totals=summary.decks.reduce((a,d)=>({due:a.due+d.due,later:a.later+d.scheduledLater,unknown:a.unknown+d.noSavedDate,cards:a.cards+d.dueCards,pairs:a.pairs+d.recordedPairs}),{due:0,later:0,unknown:0,cards:0,pairs:0});
 return <section className="sl-ui sl-tool sl-stack sl-card" aria-label="Saved review overview">
  <h3>Saved review overview</h3>
  <div className="sl-grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(115px,1fr))'}}>
   {([['Known due questions',totals.due],['Cards linked to due questions',totals.cards],['Scheduled later',totals.later],['Questions without a saved date',totals.unknown]] as const).map(([label,value])=><div className="sl-card sl-stack" key={label}><span className="sl-help">{label}</span><strong className="sl-metric">{value}</strong></div>)}
  </div>
  <p className="sl-help">As of {dateLabel(summary.asOf)} (Ireland time). These counts use saved question schedules; an absent schedule is unknown, not evidence that revision is unnecessary.</p>
  {summary.historyStatus==='ready'?<p>{totals.pairs} recorded question/session pairs linked to currently readable cards. Repeated attempts within a recorded session count once per question. This is not a mastery score or proof of independent assessment.</p>:<p>Review history is {summary.historyStatus==='missing'?'not recorded':'unavailable'}. No performance conclusion is drawn.</p>}
  {summary.ignoredQuestions+summary.ignoredHistory>0&&<p role="status">{summary.ignoredQuestions} question records and {summary.ignoredHistory} history records excluded because their identities, links or values could not be verified.</p>}
  <Checkbox label="Show only decks with known due questions" checked={dueOnly} onChange={onFilter}/>
  <Button variant="outline" size="sm" onClick={onRefresh}>Refresh review overview</Button>
  <details><summary>Review evidence by deck</summary><div className="sl-table-scroll" role="region" aria-label="Review evidence by deck">
   <table className="sl-data-table"><caption>Saved schedule and recorded evidence</caption><thead><tr><th scope="col">Deck</th><th scope="col">Due questions</th><th scope="col">Later</th><th scope="col">No saved date</th><th scope="col">Cards linked to questions</th><th scope="col">Question/session pairs</th><th scope="col">Reviewed cards</th></tr></thead><tbody>
    {summary.decks.map((d:DeckReviewSummary)=><tr key={d.deckId}><th scope="row">{d.topic}{d.subject?' · '+d.subject:''}</th><td>{d.due}</td><td>{d.scheduledLater}</td><td>{d.noSavedDate}</td><td>{d.linkedCards} / {d.cards}</td><td>{summary.historyStatus==='ready'?d.recordedPairs:'Unknown'}</td><td>{summary.historyStatus==='ready'?d.reviewedCards:'Unknown'}</td></tr>)}
   </tbody></table>
  </div></details>
  <p className="sl-help">Only unique questions with intact links inside the owning deck are counted. Old, incomplete or multi-deck links may be excluded. No grades, review dates or student records are changed.</p>
 </section>;
}
