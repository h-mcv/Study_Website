import {Fragment,type ReactNode} from 'react';
import { LegacyBoardPreview } from './LegacyBoardPreview.tsx';
import { type StudyCard } from './backup-decks.ts';
import { type InfoSection } from './structured-card-editor.ts';

function InfoSections({ sections }: { sections: InfoSection[] }) {
  return sections.map((section, index) => (
    <Fragment key={index}>
      {section.heading && <h4>{section.heading}</h4>}
      {section.points.length > 0 && <ul>{section.points.map((point, position) => (
        <li key={position}>{point.text}{point.subs.length > 0 && <ul>{point.subs.map((sub, i) => <li key={i}>{sub}</li>)}</ul>}</li>
      ))}</ul>}
    </Fragment>
  ));
}

export function StudyCardAnswer({ card,recording }: { card: StudyCard;recording?:ReactNode }) {
  const answer = card.answer;
  const wordBank=card.wordBankBack;
  if(wordBank?.kind==='synonyms')return <div className="fc-synonym-answer">{wordBank.items.map((item,index)=><span key={index}>{item}</span>)}</div>;
  if(wordBank?.kind==='verb'){
   const pronouns=[...new Set(wordBank.tenses.flatMap(t=>t.forms.map(f=>f.pronoun)))];
   return <><p className="fc-verb-heading"><strong>{wordBank.infinitive}</strong> — {wordBank.english}</p>
   {!wordBank.tenses.length?<p className="small">Tick the tenses you've learnt on the Verbs page and their conjugation tables will show here.</p>:<div className="conj-grid-wrap"><table className="conj-grid"><thead><tr><th aria-label="Pronoun"/>{wordBank.tenses.map(t=><th key={t.id} className={t.irregular?'irregular-col':undefined}>{t.label}</th>)}</tr></thead><tbody>{pronouns.map(pronoun=><tr key={pronoun}><th scope="row">{pronoun}</th>{wordBank.tenses.map(t=><td key={t.id} className={t.irregular?'irregular-col':undefined}>{t.forms.find(f=>f.pronoun===pronoun)?.form??'—'}</td>)}</tr>)}</tbody></table>{!pronouns.length&&<p className="small">No saved conjugations for these tenses.</p>}</div>}</>;
  }
  switch (answer.kind) {
    case 'list': {
      const List = answer.ordered ? 'ol' : 'ul';
      return <List>{answer.items.map((item, index) => <li key={index}>{item}</li>)}</List>;
    }
    case 'timeline': return (
      <ol>{answer.events.map((event, index) => (
        <li key={index}>{event.when && <><strong>{event.when}</strong> — </>}{event.label}</li>
      ))}</ol>
    );
    case 'info': return <InfoSections sections={answer.sections} />;
    case 'music': return (
      <div className="music-card-back">
        {answer.title && <p className="music-piece-title">{answer.title}</p>}
        {!answer.extract && answer.composer && <p className="music-meta">Composer: {answer.composer}</p>}
        {recording}
        {answer.extract&&answer.composer&&<p className="music-meta">{answer.composer}</p>}
        <InfoSections sections={answer.sections} />
        {answer.accepted.length > 0 && <><h4>Possible correct answers</h4>
          <ul>{answer.accepted.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
        {answer.uncertainties.length > 0 && <><h4>Check these details</h4>
          <ul>{answer.uncertainties.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
      </div>
    );
    case 'graph': return (
      <div className="fc-graph-answer">
        <div className="fc-wb"><LegacyBoardPreview board={answer.board} /></div>
        {answer.notes && <div className="fc-graph-description">{answer.notes}</div>}
      </div>
    );
    case 'fallback': return (
      <>
        <p className="card-text">{card.back}</p>
        <p>Use the original player for the full card format.</p>
      </>
    );
    case 'term': return <p className="card-text">{card.back}</p>;
  }
}
