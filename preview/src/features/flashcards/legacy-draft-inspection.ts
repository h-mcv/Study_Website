import { type LegacyDraft } from '../../data/legacy-draft-reader.ts';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { legacyRasterUrl } from './legacy-raster.ts';

type ImagePreview = { name: string; url: string | null };
type CardPreview = { type: string; front: string; back: string; notes: string; parts: number | null; board: unknown };
export type DraftInspection = {
  id: string;
  topic: string;
  cards: CardPreview[];
  reviewedCards: CardPreview[];
  notes: string;
  pasted: string;
  images: ImagePreview[];
};

const modes = new Set(['manual', 'edit', 'deck-edit', 'image', 'infoimage', 'paste', 'magic', 'quizlet']);
const text = (value: unknown) => typeof value === 'string' ? value : '';

function readCards(value: unknown): CardPreview[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((card: unknown) => {
    if (!isRecord(card)) return [];
    const data = isRecord(card.data) ? card.data : {};
    const board = isRecord(card.board) ? card.board : data.board;
    return [{
      type: text(card.type) || 'term',
      front: text(card.front),
      back: text(card.back),
      notes: text(card.text) || text(data.notes),
      board,
      parts: isRecord(board) && Array.isArray(board.shapes) ? board.shapes.length : null
    }];
  });
}

/** Project saved content into safe display values while keeping the backup as read. */
export function inspectLegacyDraft(backup: LegacyDraft): DraftInspection | null {
  const { snapshot, id } = backup;
  if (!modes.has(text(snapshot.mode))) return null;
  const cards = readCards(snapshot.cards);
  const reviewedCards = readCards(snapshot.reviewCards);
  const notes = text(snapshot.notesText);
  const pasted = text(snapshot.pasteText);
  const images: ImagePreview[] = Array.isArray(snapshot.images) ? snapshot.images.map((image: unknown, index) => {
    const name = isRecord(image) ? text(image.name) : '';
    return {
      name: name || 'Saved image ' + (index + 1),
      url: isRecord(image) ? legacyRasterUrl(image.dataUrl) : null
    };
  }) : [];
  if (!cards.length && !reviewedCards.length && !notes && !pasted && !images.length) return null;
  return { id, topic: text(snapshot.topic), cards, reviewedCards, notes, pasted, images };
}
