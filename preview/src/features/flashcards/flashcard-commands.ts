import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';
import { buildStructuredCard, readCardFields, type CardFields } from './structured-card-editor.ts';

import {validReviewedCards,type ReviewedCard} from './ai-card-generation.ts';
import {parsePastedCards} from './paste-cards.ts';

type Placement = { sectionId: string; subId: string };
type CardInput = { front: string; back: string; fields?: CardFields };

export type FlashcardCommand =
  | ({ kind: 'create-deck'; topic: string; subjectId: string } & CardInput)
  | { kind: 'rename-deck'; deckId: string; topic: string }
  | ({ kind: 'save-card'; deckId: string; cardId?: string; placement?: Placement } & CardInput)
  | { kind: 'save-section'; deckId: string; parentId?: string; id?: string; name: string }
  | { kind: 'move-card'; deckId: string; cardId: string; step: -1 | 1 }
  | {kind:'paste-cards';deckId:string;input:string}
  | {kind:'import-reviewed';deckId:string;cards:ReviewedCard[]}
  | {kind:'delete-card';deckId:string;cardId:string}
  | {kind:'delete-deck';deckId:string}
  | {kind:'delete-section';deckId:string;sectionId:string;subId?:string}
  | {kind:'create-folder';subjectId:string;name:string}
  | {kind:'rename-folder';folderId:string;name:string}
  | {kind:'delete-folder';folderId:string}
  | {kind:'assign-folder';deckId:string;folderId:string};

export function editableFlashcardDecks(snapshot: LegacyStudySnapshot) {
  const library = readLegacyFlashcardLibrary(snapshot);
  return library.status === 'ready' ? library.decks.flatMap(deck =>
    deck.status === 'identified' && deck.raw.isPrivate === true && !deck.raw._flashcardCardsMissing
      && !(isRecord(snapshot.flashcardDeckTombstones) && Object.hasOwn(snapshot.flashcardDeckTombstones, deck.raw.id))
      ? [deck] : []) : [];
}

function text(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
}

export function deckSyncStamp(deck: Readonly<Record<string, unknown>>, now: number) {
  const previous = deck._syncUpdatedAt;
  return Math.max(now, typeof previous === 'number' && Number.isSafeInteger(previous) && previous < Number.MAX_SAFE_INTEGER
    ? previous + 1 : 0);
}

function findSection(rows: unknown[], id: string) {
  const found = rows.filter(row => isRecord(row) && row.id === id);
  return found.length === 1 && isRecord(found[0]) ? found[0] : null;
}

function cardInput(command: CardInput) {
  return { ...(command.fields ?? readCardFields()!), front: command.front, back: command.back };
}

export function applyFlashcardCommand(snapshot: LegacyStudySnapshot, command: FlashcardCommand): ReturnType<StudyMutation> {
  const { flashcardDecks } = snapshot;
  if (Object.hasOwn(snapshot, 'flashcardDecks') && !Array.isArray(flashcardDecks)
    || Object.hasOwn(snapshot, 'flashcardDeckTombstones') && !isRecord(snapshot.flashcardDeckTombstones)) {
    return { error: 'The flashcard library needs recovery before editing.' };
  }
  const decks: unknown[] = Array.isArray(flashcardDecks) ? flashcardDecks : [];
  if(command.kind==='create-folder'||command.kind==='rename-folder'||command.kind==='delete-folder'||command.kind==='assign-folder')return applyFolderCommand(snapshot,command);
  const target = command.kind === 'create-deck' ? null : editableFlashcardDecks(snapshot).find(deck => deck.raw.id === command.deckId);
  if (command.kind !== 'create-deck' && !target) return { error: 'Choose an available private deck.' };

  const now = Date.now();
  function updateDeck(changes: Readonly<Record<string, unknown>>) {
    if (!target) return { error: 'Choose an available private deck.' };
    const updated = { ...target.raw, ...changes, _syncUpdatedAt: deckSyncStamp(target.raw, now) };
    return { snapshot: { ...snapshot, flashcardDecks: decks.map(deck => deck === target.raw ? updated : deck) } };
  }
  // No destructive writes to a published or incompletely recovered deck.
  if(target&&(command.kind==='paste-cards'||command.kind==='import-reviewed'||command.kind==='delete-card'||command.kind==='delete-deck'||command.kind==='delete-section')){
    const published=snapshot.settings.communityPublishedIds;
    if(target.raw.communitySig||published!==undefined&&(!Array.isArray(published)||published.includes(target.raw.id))||!Array.isArray(target.raw.cards)||target.cards.some(c=>c.status!=='identified'))return {error:'Recover or unpublish this deck before managing its cards.'};
    const cards:unknown[]=target.raw.cards;
    if(command.kind==='import-reviewed'){
      if(!validReviewedCards(command.cards))return {error:'Review all suggested cards before saving.'};
      return updateDeck({cards:[...cards,...command.cards.map(card=>({id:crypto.randomUUID(),front:card.front.trim(),back:card.back.trim()}))]});
    }
    if(command.kind==='paste-cards'){
      const parsed=parsePastedCards(command.input);
      if(parsed.tooLarge||parsed.invalid.length||!parsed.cards.length)return {error:'Review all lines before importing (up to 200 complete cards).'};
      return updateDeck({cards:[...cards,...parsed.cards.map(card=>({id:crypto.randomUUID(),...card}))]});
    }
    if(command.kind==='delete-card'){
      const found=target.cards.find(c=>c.status==='identified'&&c.raw.id===command.cardId);
      if(!found||found.status!=='identified')return {error:'Choose an existing card.'};
      // Saved questions may reference this card. Keep historical evidence intact;
      // the review reader already excludes missing source references.
      return updateDeck({cards:cards.filter(c=>c!==found.raw)});
    }
    if(command.kind==='delete-section'){
      if(!Array.isArray(target.raw.sections))return {error:'Choose an available section.'};
      const sections:unknown[]=target.raw.sections,section=findSection(sections,command.sectionId);
      if(!section)return {error:'Choose an available section.'};
      const sub=command.subId&&Array.isArray(section.subs)?findSection(section.subs,command.subId):null;
      if(command.subId&&!sub)return {error:'Choose an available subsection.'};
      const updated=cards.map(card=>{
        if(!isRecord(card)||card.secId!==command.sectionId||command.subId&&card.subId!==command.subId)return card;
        const copy={...card};delete copy.subId;if(!command.subId)delete copy.secId;return copy;
      });
      return updateDeck({cards:updated,sections:command.subId?sections.map(s=>s===section?{...section,subs:(section.subs as unknown[]).filter(row=>row!==sub)}:s):sections.filter(s=>s!==section)});
    }
    const folders=snapshot.flashcardFolders;
    if(folders!==undefined&&(!Array.isArray(folders)||folders.some(f=>!isRecord(f)||!Array.isArray(f.deckIds)||f.deckIds.some(id=>typeof id!=='string'))))return {error:'Saved folders need review before deleting this deck.'};
    const tombstones=isRecord(snapshot.flashcardDeckTombstones)?snapshot.flashcardDeckTombstones:{};
    return {snapshot:{...snapshot,flashcardDecks:decks.filter(d=>d!==target.raw),flashcardDeckTombstones:{...tombstones,[target.raw.id]:deckSyncStamp(target.raw,now)},...(Array.isArray(folders)?{flashcardFolders:folders.map(f=>isRecord(f)&&Array.isArray(f.deckIds)?{...f,deckIds:f.deckIds.filter(id=>id!==target.raw.id)}:f)}:{})}};
  }
  if (command.kind === 'save-section' && target) {
    if (!text(command.name, 100) || (Object.hasOwn(target.raw, 'sections') && !Array.isArray(target.raw.sections))) {
      return { error: 'Enter a section name. Existing unreadable sections need recovery.' };
    }
    const sections: unknown[] = Array.isArray(target.raw.sections) ? target.raw.sections : [];
    const parent = command.parentId ? findSection(sections, command.parentId) : null;
    if (command.parentId && (!parent || (Object.hasOwn(parent, 'subs') && !Array.isArray(parent.subs)))) {
      return { error: 'Choose an available parent section.' };
    }
    const entries: unknown[] = parent ? Array.isArray(parent.subs) ? parent.subs : [] : sections;
    const existing = command.id ? findSection(entries, command.id) : null;
    const name = command.name.trim();
    if ((command.id && !existing) || entries.some(row => row !== existing && isRecord(row)
      && typeof row.name === 'string' && row.name.trim().toLowerCase() === name.toLowerCase())) {
      return { error: 'This section name is already in use or the section is unavailable.' };
    }
    const next = { ...existing, id: command.id ?? crypto.randomUUID(), name, ...(!existing && !parent ? { subs: [] } : {}) };
    const updated = existing ? entries.map(row => row === existing ? next : row) : [...entries, next];
    return updateDeck({ sections: parent ? sections.map(row => row === parent ? { ...parent, subs: updated } : row) : updated });
  }
  if (command.kind === 'move-card' && target && (command.step === -1 || command.step === 1)) {
    const cards: unknown[] = Array.isArray(target.raw.cards) ? target.raw.cards.slice() : [];
    const index = target.cards.findIndex(card => card.status === 'identified' && card.raw.id === command.cardId);
    const neighbor = index + command.step;
    if (index < 0 || target.cards[neighbor]?.status !== 'identified') return { error: 'This card cannot move further.' };
    [cards[index], cards[neighbor]] = [cards[neighbor], cards[index]];
    return updateDeck({ cards });
  }
  if (command.kind === 'save-card' && target) {
    const previous = command.cardId ? target.cards.find(card => card.status === 'identified' && card.raw.id === command.cardId) : null;
    if (command.cardId && previous?.status !== 'identified') return { error: 'This card needs recovery before editing.' };
    const built = buildStructuredCard(cardInput(command), previous?.status === 'identified' ? previous.raw : undefined);
    if ('error' in built) return { error: built.error };
    const { placement } = command;
    const nextPlacement: { secId?: string; subId?: string } = {};
    if (placement) {
      const sections: unknown[] = Array.isArray(target.raw.sections) ? target.raw.sections : [];
      const section = placement.sectionId ? findSection(sections, placement.sectionId) : null;
      if ((placement.sectionId && !section)
        || (placement.subId && (!Array.isArray(section?.subs) || !findSection(section.subs, placement.subId)))) {
        return { error: 'Choose an available section.' };
      }
      if (placement.sectionId) nextPlacement.secId = placement.sectionId;
      if (placement.subId) nextPlacement.subId = placement.subId;
    }
    const card: Record<string, unknown> = { ...(previous?.status === 'identified' ? previous.raw : {}),
      id: command.cardId ?? crypto.randomUUID(), ...built.card };
    if (placement) {
      delete card.secId;
      delete card.subId;
      Object.assign(card, nextPlacement);
    }
    const cards: unknown[] = Array.isArray(target.raw.cards) ? target.raw.cards : [];
    const nextCards = previous ? cards.map(record => record === previous.raw ? card : record) : [...cards, card];
    return updateDeck({ cards: nextCards });
  }
  if (command.kind !== 'create-deck' && command.kind !== 'rename-deck') return { error: 'Choose an available private deck.' };
  const subjectId = command.kind === 'create-deck' ? command.subjectId : target?.raw.subjectId;
  if (!text(command.topic, 120)) return { error: 'Enter a name for the deck.' };
  const topic = command.topic.trim();
  if (decks.some(deck => deck !== target?.raw && isRecord(deck) && deck.subjectId === subjectId
    && typeof deck.topic === 'string' && deck.topic.trim().toLowerCase() === topic.toLowerCase())) {
    return { error: 'This subject already has a deck with that name.' };
  }
  if (target) {
    return updateDeck({ topic });
  }
  if (command.kind !== 'create-deck' || typeof subjectId !== 'string' || (subjectId && (!Array.isArray(snapshot.subjects)
      || snapshot.subjects.filter(subject => isRecord(subject) && subject.id === subjectId).length !== 1))) {
    return { error: 'Enter the first card and choose an available subject.' };
  }
  const built = buildStructuredCard(cardInput(command));
  if ('error' in built) return { error: built.error };
  const deck = {
    id: crypto.randomUUID(), subjectId, topic, isPrivate: true, keepOrder: true, createdAt: now, _syncUpdatedAt: now,
    cards: [{ id: crypto.randomUUID(), ...built.card }]
  };
  return { snapshot: { ...snapshot, flashcardDecks: [...decks, deck] } };
}

type Folder={id:string;name:string;subjectId:string;deckIds:string[]};
function validFolder(value:unknown):value is Folder&Record<string,unknown>{
 return isRecord(value)&&text(value.id,200)&&text(value.name,120)&&typeof value.subjectId==='string'&&Array.isArray(value.deckIds)&&value.deckIds.every(id=>typeof id==='string');
}
export function readFlashcardFolders(snapshot:LegacyStudySnapshot){
 const raw=snapshot.flashcardFolders;
 if(raw===undefined)return [] as Folder[];
 if(!Array.isArray(raw)||!raw.every(validFolder)||new Set(raw.map(f=>f.id)).size!==raw.length)return null;
 return raw;
}
type FolderCommand=Extract<FlashcardCommand,{kind:'create-folder'|'rename-folder'|'delete-folder'|'assign-folder'}>;
function applyFolderCommand(snapshot:LegacyStudySnapshot,command:FolderCommand):ReturnType<StudyMutation>{
 const folders=readFlashcardFolders(snapshot);
 if(!folders)return {error:'Saved folders need recovery before editing.'};
 if(command.kind==='assign-folder'){
  const deck=editableFlashcardDecks(snapshot).find(d=>d.raw.id===command.deckId);
  if(!deck)return {error:'Choose an available private deck.'};
  const folder=folders.find(f=>f.id===command.folderId);
  if(command.folderId&&(!folder||folder.subjectId!==deck.raw.subjectId))return {error:'Choose a folder for the same subject.'};
  return {snapshot:{...snapshot,flashcardFolders:folders.map(f=>({...f,deckIds:[...f.deckIds.filter(id=>id!==command.deckId),...(f.id===command.folderId?[command.deckId]:[])]}))}};
 }
 const existing=command.kind==='create-folder'?null:folders.find(f=>f.id===command.folderId);
 if(command.kind!=='create-folder'&&!existing)return {error:'Choose an available folder.'};
 if(command.kind==='delete-folder')return {snapshot:{...snapshot,flashcardFolders:folders.filter(f=>f!==existing)}};
 const subjectId=command.kind==='create-folder'?command.subjectId:existing!.subjectId;
 if(subjectId&&(!Array.isArray(snapshot.subjects)||snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId).length!==1))return {error:'Choose an available subject.'};
 if(!text(command.name,120))return {error:'Enter a folder name.'};
 const name=command.name.trim();
 if(folders.some(f=>f!==existing&&f.subjectId===subjectId&&f.name.trim().toLowerCase()===name.toLowerCase()))return {error:'This folder name is already in use.'};
 return {snapshot:{...snapshot,flashcardFolders:existing?folders.map(f=>f===existing?{...f,name}:f):[...folders,{id:crypto.randomUUID(),name,subjectId,deckIds:[]}]}};
}
