import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';

type NamedSection = { id: string; name: string };
type Section = NamedSection & { subs: NamedSection[] };
type InfoSection = { heading: string; points: { text: string; subs: string[] }[] };
type StructuredAnswer =
  | { kind: 'list'; items: string[]; ordered: boolean }
  | { kind: 'timeline'; events: { when: string; label: string }[] }
  | { kind: 'info'; sections: InfoSection[] }
  | { kind: 'graph'; board: unknown; notes: string };

export type StudyCard = {
  id: string; front: string; back: string; sectionId: string | null; subId: string | null;
  answer: StructuredAnswer | { kind: 'term' | 'fallback' };
};
export type StudyDeck = {
  id: string; topic: string; subject: string; cards: StudyCard[];
  sections: Section[]; keepOrder: boolean; skipped: number;
};

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function lines(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(text);
}

function infoSections(value: unknown): InfoSection[] | null {
  if (!Array.isArray(value) || !value.length) return null;
  const sections: InfoSection[] = [];
  for (const section of value as unknown[]) {
    if (!isRecord(section) || !Array.isArray(section.points)) return null;
    const points: InfoSection['points'] = [];
    for (const point of section.points as unknown[]) {
      if (text(point)) points.push({ text: point, subs: [] });
      else if (isRecord(point) && text(point.text)) {
        points.push({ text: point.text, subs: Array.isArray(point.subs) ? (point.subs as unknown[]).filter(text) : [] });
      } else return null;
    }
    const heading = typeof section.heading === 'string' ? section.heading : '';
    if (heading || points.length) sections.push({ heading, points });
  }
  return sections.some(section => section.points.length) ? sections : null;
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
      const sections = infoSections(data.sections);
      if (sections) return { kind: 'info', sections };
      break;
    }
    case 'graph':
      if (isRecord(data.board) && Array.isArray(data.board.shapes) && data.board.shapes.length) {
        return { kind: 'graph', board: data.board, notes: typeof data.notes === 'string' ? data.notes : '' };
      }
      break;
  }
  return { kind: 'fallback' };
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
    const sections = uniqueSections(deck.raw.sections).map(({ id, name, subs }) => ({
      id, name, subs: uniqueSections(subs).map(sub => ({ id: sub.id, name: sub.name }))
    }));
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
      cards.push({ id, front, back: typeof back === 'string' ? back : '', answer,
        sectionId: section?.id ?? null, subId: sub?.id ?? null });
    }
    if (!cards.length) continue;
    const { id, topic, subjectId, keepOrder } = deck.raw;
    decks.push({
      id, topic: text(topic) ? topic : 'Untitled deck',
      subject: typeof subjectId === 'string' ? subjects.get(subjectId) ?? '' : '',
      cards, sections, keepOrder: !!keepOrder, skipped: deck.cards.length - cards.length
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
