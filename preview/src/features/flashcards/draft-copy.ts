import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

export type DraftTextCard = { front: string; back: string };

/** Recover text as a new independent private deck. The original draft remains untouched. */
export function copyManualDraft(snapshot: LegacyStudySnapshot, subjectId: string, topic: string, cards: readonly DraftTextCard[]) {
  if (typeof subjectId !== 'string' || typeof topic !== 'string' || !topic.trim() || topic.length > 120
      || !Array.isArray(cards) || !cards.length || cards.length > 1000
      || !cards.every(card => isRecord(card) && typeof card.front === 'string' && card.front.trim() && card.front.length <= 2000
        && typeof card.back === 'string' && card.back.trim() && card.back.length <= 20000)) return { error: 'Enter a deck name and complete text on every card.' } as const;
  if (subjectId && (!Array.isArray(snapshot.subjects) || snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId).length!==1))
    return { error: 'The original subject is no longer available.' } as const;
  if (Object.hasOwn(snapshot,'flashcardDecks') && !Array.isArray(snapshot.flashcardDecks))
    return { error: 'The saved library needs recovery before adding cards.' } as const;
  const decks:unknown[]=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
  const name=topic.trim();
  if(decks.some(d=>isRecord(d)&&d.subjectId===subjectId&&typeof d.topic==='string'&&d.topic.trim().toLowerCase()===name.toLowerCase()))
    return {error:'Choose a different name. Existing decks will not be overwritten.'} as const;
  const now=Date.now();
  const deck={id:crypto.randomUUID(),subjectId,topic:name,isPrivate:true,keepOrder:true,createdAt:now,_syncUpdatedAt:now,
    cards:cards.map(card=>({id:crypto.randomUUID(),front:card.front,back:card.back}))};
  return {snapshot:{...snapshot,flashcardDecks:[...decks,deck]}} as const;
}
