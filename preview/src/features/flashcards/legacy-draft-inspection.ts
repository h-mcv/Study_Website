import { type LegacyDraft } from '../../data/legacy-draft-reader.ts';
import { isRecord } from '../../data/legacy-snapshot.ts';

type ImagePreview = { name: string; url: string | null };
type CardPreview = { type: string; front: string; back: string; notes: string; parts: number | null };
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

function rasterUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 4_000_000) return null;
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const encoded = match[2];
  if (!encoded || encoded.length % 4 !== 0) return null;
  const bytes = atob(encoded.slice(0, 16));
  switch (match[1]) {
    case 'png': return bytes.startsWith('\x89PNG\r\n\x1a\n') ? value : null;
    case 'jpeg': return bytes.startsWith('\xff\xd8\xff') ? value : null;
    case 'gif': return /^GIF8[79]a/.test(bytes) ? value : null;
    case 'webp': return bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP' ? value : null;
    default: return null;
  }
}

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
      url: isRecord(image) ? rasterUrl(image.dataUrl) : null
    };
  }) : [];
  if (!cards.length && !reviewedCards.length && !notes && !pasted && !images.length) return null;
  return { id, topic: text(snapshot.topic), cards, reviewedCards, notes, pasted, images };
}
