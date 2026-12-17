import {readMathTemplate,type MathTemplate} from './math-variants.ts';
import {readWorkingCriterion,type WorkingCriterion} from './working-recall.ts';
import {readAlgebraCriterion,type AlgebraCriterion} from './algebra-recall.ts';
import {readNumericCriterion,type NumericCriterion} from './numeric-recall.ts';
import {readExactRecallAnswers} from './exact-recall.ts';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import {readDeckDiagram,type DeckDiagram} from './deck-diagram.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';
import { readInfoSections, type InfoSection } from './structured-card-editor.ts';

type NamedSection = { id: string; name: string };
type Section = NamedSection & { subs: NamedSection[] };
type StructuredAnswer =
  | { kind: 'list'; items: string[]; ordered: boolean }
  | { kind: 'timeline'; events: { when: string; label: string }[] }
  | { kind: 'info'; sections: InfoSection[] }
  | { kind: 'graph'; board: unknown; notes: string }
  | { kind: 'music'; title: string; composer: string; sections: InfoSection[]; extract: boolean;
      audioPath: string; start: number; end: number | null; accepted: string[]; uncertainties: string[] };

export type StudyCard = {
  id: string; front: string; back: string; sectionId: string | null; subId: string | null;
  /** Presentation-only metadata for virtual word bank cards, never persisted to decks. */
  faceLabels?:readonly [string,string];
  wordBankBack?:{kind:'synonyms';items:string[]}|{kind:'verb';infinitive:string;english:string;tenses:{id:string;label:string;irregular:boolean;forms:{pronoun:string;form:string}[]}[]};
  answer: StructuredAnswer | { kind: 'term' | 'fallback' }; exactRecallAnswers?:string[]; numericCriterion?:NumericCriterion; algebraCriterion?:AlgebraCriterion; workingCriterion?:WorkingCriterion; mathTemplate?:MathTemplate;
};
export type StudyDeck = {
  id: string; topic: string; subject: string; subjectId?:string; cards: StudyCard[];
  sections: Section[]; keepOrder: boolean; skipped: number; diagram?:DeckDiagram;
};

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function lines(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(text);
}

function readAnswer(type: unknown, data: unknown): StudyCard['answer'] {
  if (type == null || type === 'term') return { kind: 'term' };
  if (!isRecord(data)) return { kind: 'fallback' };
  switch (type) {
    case 'list':
      if (lines(data.items)) return { kind: 'list', items: data.items, ordered: data.ordered === true };
      break;
    case 'timeline': {
      if (!Array.isArray(data.events) || !data.events.length) break;
      const events: { when: string; label: string }[] = [];
      for (const event of data.events as unknown[]) {
        if (!isRecord(event) || !text(event.label)) return { kind: 'fallback' };
        events.push({ when: typeof event.when === 'string' ? event.when : '', label: event.label });
      }
      return { kind: 'timeline', events };
    }
    case 'info': {
      const sections = readInfoSections(data.sections);
      if (sections) return { kind: 'info', sections };
      break;
    }
    case 'graph':
      if (isRecord(data.board) && Array.isArray(data.board.shapes) && data.board.shapes.length) {
        return { kind: 'graph', board: data.board, notes: typeof data.notes === 'string' ? data.notes : '' };
      }
      break;
    case 'music-set-work':
    case 'music-extract': {
      const extract = type === 'music-extract';
      const sections = readInfoSections(extract ? data.analysis : data.sections);
      if (!sections) break;
      const start = extract && typeof data.startSeconds === 'number' && Number.isFinite(data.startSeconds)
        ? Math.max(0, data.startSeconds) : 0;
      const end = extract && typeof data.endSeconds === 'number' && Number.isFinite(data.endSeconds) && data.endSeconds > start
        ? data.endSeconds : null;
      return { kind: 'music', extract, sections, start, end, title: typeof data.pieceTitle === 'string' ? data.pieceTitle : '',
        composer: typeof data.composer === 'string' ? data.composer : '',
        audioPath: typeof data.audioPath === 'string' ? data.audioPath : '',
        accepted: Array.isArray(data.acceptedAnswers) ? (data.acceptedAnswers as unknown[]).filter(text) : [],
        uncertainties: Array.isArray(data.uncertainties) ? (data.uncertainties as unknown[]).filter(text) : [] };
    }
  }
  return { kind: 'fallback' };
}

export function readDeckSections(value: unknown): Section[] {
  return uniqueSections(value).map(({ id, name, subs }) => ({
    id, name, subs: uniqueSections(subs).map(sub => ({ id: sub.id, name: sub.name }))
  }));
}

function uniqueSections(value: unknown): (NamedSection & { subs: unknown })[] {
  if (!Array.isArray(value)) return [];
  const sections = new Map<string, (NamedSection & { subs: unknown }) | null>();
  for (const item of value as unknown[]) {
    if (!isRecord(item) || !text(item.id)) continue;
    sections.set(item.id, text(item.name) && !sections.has(item.id)
      ? { id: item.id, name: item.name, subs: item.subs } : null);
  }
  return [...sections.values()].filter(item => item !== null);
}

export function readStudyDecks(snapshot: LegacyStudySnapshot) {
  const library = readLegacyFlashcardLibrary(snapshot);
  if (library.status !== 'ready') return { status: library.status } as const;

  const subjects = new Map<string, string>();
  for (const raw of Array.isArray(snapshot.subjects) ? snapshot.subjects : []) {
    if (isRecord(raw) && text(raw.id) && text(raw.name)) subjects.set(raw.id, raw.name);
  }

  const tombstones = snapshot.flashcardDeckTombstones;
  const decks: StudyDeck[] = [];
  for (const deck of library.decks) {
    if (deck.status !== 'identified' || deck.raw._flashcardCardsMissing
      || (isRecord(tombstones) && Object.hasOwn(tombstones, deck.raw.id))) continue;
    const sections = readDeckSections(deck.raw.sections);
    const byId = new Map(sections.map(section => [section.id, section]));
    const cards: StudyCard[] = [];
    for (const card of deck.cards) {
      if (card.status !== 'identified') continue;
      const { id, front, back, type, data, secId, subId } = card.raw;
      if (!text(front)) continue;
      const answer = readAnswer(type, data);
      if ((answer.kind === 'term' || answer.kind === 'fallback') && !text(back)) continue;
      const section = typeof secId === 'string' ? byId.get(secId) : undefined;
      const sub = section?.subs.find(entry => entry.id === subId);
      const exact=answer.kind==='term'&&card.raw.backHtml==null?readExactRecallAnswers(data):null;
      const numeric=answer.kind==='term'&&card.raw.backHtml==null&&!exact?readNumericCriterion(data):null;
      const algebra=answer.kind==='term'&&card.raw.backHtml==null&&!exact&&!numeric?readAlgebraCriterion(data):null;
      const working=answer.kind==='term'&&card.raw.backHtml==null&&!exact&&!numeric&&!algebra?readWorkingCriterion(data):null;
      const template=answer.kind==='term'&&card.raw.backHtml==null&&!exact&&!numeric&&!algebra&&!working?readMathTemplate(data):null;
      cards.push({ id, front, back: typeof back === 'string' ? back : '', answer,...(exact?{exactRecallAnswers:exact}:{}),...(numeric?{numericCriterion:numeric}:{}),...(algebra?{algebraCriterion:algebra}:{}),...(working?{workingCriterion:working}:{}),...(template?{mathTemplate:template}:{}),
        sectionId: section?.id ?? null, subId: sub?.id ?? null });
    }
    const diagram=readDeckDiagram(deck.raw.diagram);
    if (!cards.length&&!diagram?.imageDataUrl) continue;
    const { id, topic, subjectId, keepOrder } = deck.raw;
    decks.push({
      id, topic: text(topic) ? topic : 'Untitled deck',
      subject: typeof subjectId === 'string' ? subjects.get(subjectId) ?? '' : '',
      ...(typeof subjectId==='string'?{subjectId}:{}),
      cards, sections, keepOrder: !!keepOrder, skipped: deck.cards.length - cards.length,...(diagram?.imageDataUrl?{diagram}:{})
    });
  }
  return { status: 'ready', decks, skipped: library.decks.length - decks.length } as const;
}

export function shuffleStudyCards<T>(items: readonly T[], random = Math.random): T[] {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

export function startTimeline(items: readonly string[]): number[] {
  const order = shuffleStudyCards(items.map((_, index) => index));
  return order.every((value, index) => value === index) ? order.reverse() : order;
}


export type MixedRecallRef={deckId:string;cardId:string};
export type MixedRecallCard={deck:StudyDeck;card:StudyCard};

/** A bounded round-robin across subjects and their decks; never mutates the source.
 * Respect ordered decks, shuffle others. Card identity stays deck-scoped. */
export function mixedRecallCards(decks:readonly StudyDeck[],accept:(card:StudyCard)=>boolean,limit:number,random=Math.random):MixedRecallCard[]{
 if(!Number.isSafeInteger(limit)||limit<1)return [];
 const groups=new Map<string,{deck:StudyDeck;cards:StudyCard[];index:number}[]>();
 const seenDecks=new Set<string>();
 for(const deck of decks){
  if(seenDecks.has(deck.id))continue;
  seenDecks.add(deck.id);
  const eligible=deck.cards.filter(accept);
  if(!eligible.length)continue;
  const key=deck.subjectId??'';
  const group=groups.get(key)??[];
  group.push({deck,cards:deck.keepOrder?eligible:shuffleStudyCards(eligible,random),index:0});
  groups.set(key,group);
 }
 const queues=[...groups.values()].map(decks=>({decks,next:0}));
 const selected:MixedRecallCard[]=[];
 let added=true;
 while(added&&selected.length<limit){
  added=false;
  for(const group of queues){
   if(selected.length>=limit)break;
   for(let attempt=0;attempt<group.decks.length;attempt++){
    const current=group.decks[group.next]!;
    group.next=(group.next+1)%group.decks.length;
    const card=current.cards[current.index];
    if(!card)continue;
    current.index++;
    selected.push({deck:current.deck,card});
    added=true;
    break;
   }
  }
 }
 return selected;
}
