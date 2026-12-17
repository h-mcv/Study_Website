import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';
import {folderSubjects,readFolders} from './folder-commands.ts';
import {mergeDeckDiagram,type DeckDiagram} from './deck-diagram.ts';
import {retireEditedCardQuestions} from '../learning/question-source-version.ts';
import { buildStructuredCard, readCardFields, type CardFields } from './structured-card-editor.ts';

type Placement = { sectionId: string; subId: string };
type CardInput = { front: string; back: string; fields?: CardFields };

export type FlashcardCommand =
  | ({ kind: 'create-deck'; topic: string; subjectId: string } & CardInput)
  | { kind: 'rename-deck'; deckId: string; topic: string }
  | {kind:'create-deck-terms';subjectId:string;topic:string;cards:readonly {front:string;back:string}[]}
  | {kind:'move-deck-subject';deckId:string;subjectId:string}
  | { kind:'save-diagram';deckId:string;diagram:DeckDiagram }
  | ({ kind: 'save-card'; deckId: string; cardId?: string; placement?: Placement; beforeCardId?:string } & CardInput)
  | { kind: 'place-card'; deckId: string; cardId: string; placement: Placement }
  | { kind: 'save-section'; deckId: string; parentId?: string; id?: string; name: string }
  | { kind: 'move-card'; deckId: string; cardId: string; step: -1 | 1 }
  | {kind:'reorder-card';deckId:string;cardId:string;beforeCardId:string|null}
  | {kind:'set-deck-order';deckId:string;keepOrder:boolean}
  | {kind:'delete-section';deckId:string;sectionId:string;subId?:string}
  | { kind: 'delete-card'; deckId: string; cardId: string }
  | { kind: 'delete-deck'; deckId: string }
  | ({ kind: 'import-terms'; deckId: string; cards: readonly {front:string;back:string}[]; placement?:Placement });

export function editableFlashcardDecks(snapshot: LegacyStudySnapshot, ownedDesktop = false) {
  const library = readLegacyFlashcardLibrary(snapshot);
  return library.status === 'ready' ? library.decks.flatMap(deck =>
    deck.status === 'identified' && (ownedDesktop || deck.raw.isPrivate === true) && !deck.raw._flashcardCardsMissing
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

export function applyFlashcardCommand(snapshot: LegacyStudySnapshot, command: FlashcardCommand, ownedDesktop = false): ReturnType<StudyMutation> {
  const { flashcardDecks } = snapshot;
  if (Object.hasOwn(snapshot, 'flashcardDecks') && !Array.isArray(flashcardDecks)
    || Object.hasOwn(snapshot, 'flashcardDeckTombstones') && !isRecord(snapshot.flashcardDeckTombstones)) {
    return { error: 'The flashcard library needs recovery before editing.' };
  }
  const decks: unknown[] = Array.isArray(flashcardDecks) ? flashcardDecks : [];
  const target = command.kind === 'create-deck' || command.kind==='create-deck-terms' ? null : editableFlashcardDecks(snapshot, ownedDesktop).find(deck => deck.raw.id === command.deckId);
  if (command.kind !== 'create-deck' && command.kind!=='create-deck-terms' && !target) return { error: 'Choose an available private deck.' };

  const now = Date.now();
  function updateDeck(changes: Readonly<Record<string, unknown>>) {
    if (!target) return { error: 'Choose an available private deck.' };
    const updated = { ...target.raw, ...changes, _syncUpdatedAt: deckSyncStamp(target.raw, now) };
    return { snapshot: { ...snapshot, flashcardDecks: decks.map(deck => deck === target.raw ? updated : deck) } };
  }
  if(command.kind==='create-deck-terms'){
    if(!folderSubjects(snapshot).some(s=>s.id===command.subjectId)||!text(command.topic,120)||!Array.isArray(command.cards)||command.cards.length<1||command.cards.length>200||command.cards.some(card=>!isRecord(card)||!text(card.front,2000)||!text(card.back,20000)))return {error:'Choose an active subject, deck name and up to 200 complete pairs.'};
    const topic=command.topic.trim();
    if(decks.some(deck=>isRecord(deck)&&deck.subjectId===command.subjectId&&typeof deck.topic==='string'&&deck.topic.trim().toLowerCase()===topic.toLowerCase()))return {error:'A deck with that name already exists. Import into it explicitly.'};
    const seen=new Set<string>(),cards:Record<string,unknown>[]=[];let total=0;
    for(const row of command.cards){const front=row.front.trim(),back=row.back.trim(),key=JSON.stringify([front,back]);total+=key.length;if(total>1000000)return {error:'Import a smaller batch.'};if(seen.has(key))continue;seen.add(key);cards.push({id:crypto.randomUUID(),front,back});}
    return {snapshot:{...snapshot,flashcardDecks:[...decks,{id:crypto.randomUUID(),subjectId:command.subjectId,topic,isPrivate:true,keepOrder:true,createdAt:now,_syncUpdatedAt:now,cards}]}};
  }
  if(command.kind==='move-deck-subject'&&target){
    if((!ownedDesktop&&(target.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id)))||target.cards.some(card=>card.status!=='identified')||!folderSubjects(snapshot).some(s=>s.id===command.subjectId)||target.raw.subjectId===command.subjectId||!text(target.raw.topic,120))return {error:'Choose an identified, unpublished deck and a different active subject.'};
    const topic=target.raw.topic.trim().toLowerCase();
    if(decks.some(deck=>deck!==target.raw&&isRecord(deck)&&deck.subjectId===command.subjectId&&typeof deck.topic==='string'&&deck.topic.trim().toLowerCase()===topic))return {error:'The destination subject already has a deck with that name.'};
    const folders=readFolders(snapshot);if(!folders)return {error:'Existing folders need recovery before moving the deck.'};
    const updated={...target.raw,subjectId:command.subjectId,_syncUpdatedAt:deckSyncStamp(target.raw,now)};
    return {snapshot:{...snapshot,flashcardDecks:decks.map(deck=>deck===target.raw?updated:deck),...(snapshot.flashcardFolders!==undefined?{flashcardFolders:folders.map(folder=>folder.deckIds.includes(target.raw.id)?{...folder,deckIds:folder.deckIds.filter(id=>id!==target.raw.id)}:folder)}:{})}};
  }
  if(command.kind==='save-diagram'&&target){
    if((!ownedDesktop&&(target.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id)))||target.cards.some(card=>card.status!=='identified'))return {error:'Choose an identified, unpublished private deck.'};
    const diagram=mergeDeckDiagram(target.raw.diagram,command.diagram);
    return diagram?updateDeck({diagram}):{error:'The diagram or its existing saved points need recovery.'};
  }
  if (command.kind === 'delete-deck' && target) {
    // Deletion uses the original deck tombstone and folder membership format.
    // Never delete a shared/published, incomplete or ambiguous deck.
    if(target.cards.some(card=>card.status!=='identified')||target.raw.isPrivate!==true||target.raw.communitySig||
       Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id))
      return {error:'Review the original or published deck before deleting it.'};
    const folders=snapshot.flashcardFolders;
    if(folders!==undefined&&(!Array.isArray(folders)||folders.some(folder=>!isRecord(folder)||!Array.isArray(folder.deckIds))))
      return {error:'Review the existing flashcard folders before deleting a deck.'};
    const tombstones=isRecord(snapshot.flashcardDeckTombstones)?snapshot.flashcardDeckTombstones:{};
    return {snapshot:{...snapshot,flashcardDecks:decks.filter(deck=>deck!==target.raw),
      flashcardDeckTombstones:{...tombstones,[target.raw.id]:deckSyncStamp(target.raw,now)},
      ...(Array.isArray(folders)?{flashcardFolders:folders.map(folder=>isRecord(folder)&&Array.isArray(folder.deckIds)&&folder.deckIds.includes(target.raw.id)?{...folder,deckIds:folder.deckIds.filter(id=>id!==target.raw.id)}:folder)}:{})}};
  }
  if(target&&(command.kind==='set-deck-order'||command.kind==='delete-section'||command.kind==='reorder-card')){
    if((!ownedDesktop&&(target.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id)))||target.cards.some(card=>card.status!=='identified'))return {error:'Choose an identified, unpublished private deck.'};
    const cards=Array.isArray(target.raw.cards)?target.raw.cards:[];
    if(command.kind==='set-deck-order')return typeof command.keepOrder==='boolean'?updateDeck({keepOrder:command.keepOrder}):{error:'Choose a valid deck order.'};
    if(command.kind==='reorder-card'){
      const from=cards.findIndex(card=>isRecord(card)&&card.id===command.cardId);
      const before=command.beforeCardId===null?cards.length:cards.findIndex(card=>isRecord(card)&&card.id===command.beforeCardId);
      if(from<0||before<0||from===before)return {error:'Choose distinct available cards.'};
      const next=cards.slice(),[moved]=next.splice(from,1);next.splice(before>from?before-1:before,0,moved);
      return updateDeck({cards:next,keepOrder:true});
    }
    const sections=target.raw.sections;
    if(!Array.isArray(sections)||sections.some(row=>!isRecord(row)||typeof row.id!=='string'||!row.id||sections.filter(other=>isRecord(other)&&other.id===row.id).length!==1||row.subs!==undefined&&(!Array.isArray(row.subs)||row.subs.some(sub=>!isRecord(sub)||typeof sub.id!=='string'||!sub.id))))return {error:'Saved sections need recovery before removal.'};
    const section=findSection(sections,command.sectionId);
    if(!section)return {error:'Choose an available section.'};
    const subs=Array.isArray(section.subs)?section.subs:[];
    if(command.subId&&!findSection(subs,command.subId))return {error:'Choose an available subsection.'};
    const nextSections=command.subId?sections.map(row=>row===section?{...section,subs:subs.filter(sub=>!isRecord(sub)||sub.id!==command.subId)}:row):sections.filter(row=>row!==section);
    const nextCards=cards.map(card=>{
      if(!isRecord(card)||card.secId!==command.sectionId||command.subId&&card.subId!==command.subId)return card;
      const updated={...card};delete updated.subId;if(!command.subId)delete updated.secId;return updated;
    });
    return updateDeck({sections:nextSections,cards:nextCards});
  }
  if (command.kind === 'place-card' && target) {
    const card = target.cards.find(entry => entry.status === 'identified' && entry.raw.id === command.cardId);
    if (!card || card.status !== 'identified') return { error: 'Choose an available card.' };
    const { sectionId, subId } = command.placement;
    const sections = Array.isArray(target.raw.sections) ? target.raw.sections : [];
    const section = sectionId ? findSection(sections, sectionId) : null;
    if (sectionId && !section || subId && (!Array.isArray(section?.subs) || !findSection(section.subs, subId))) {
      return { error: 'Choose an available section.' };
    }
    const updated = { ...card.raw };
    if (sectionId) updated.secId = sectionId;
    else delete updated.secId;
    if (subId) updated.subId = subId;
    else delete updated.subId;
    const cards = Array.isArray(target.raw.cards) ? target.raw.cards : [];
    return updateDeck({ cards: cards.map(row => row === card.raw ? updated : row) });
  }
  if(command.kind==='delete-card'&&target){
    const card=target.cards.find(entry=>entry.status==='identified'&&entry.raw.id===command.cardId);
    if(!card||card.status!=='identified'||(!ownedDesktop&&(target.raw.communitySig||
       Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id))))
      return {error:'Choose an identified card in an unpublished private deck.'};
    const cards=Array.isArray(target.raw.cards)?target.raw.cards:[];
    return updateDeck({cards:cards.filter(row=>row!==card.raw)});
  }
  if(command.kind==='import-terms'&&target){
    if((!ownedDesktop&&(target.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id)))||target.cards.some(card=>card.status!=='identified'))return {error:'Choose an identified, unpublished private deck.'};
    if(!Array.isArray(command.cards)||command.cards.length<1||command.cards.length>200||
      command.cards.some(card=>!isRecord(card)||!text(card.front,2000)||!text(card.back,20000)))
      return {error:'Import between 1 and 200 complete prompt/answer pairs.'};
    const placement=command.placement;
    const sections=Array.isArray(target.raw.sections)?target.raw.sections:[];
    const section=placement?.sectionId?findSection(sections,placement.sectionId):null;
    if(placement&&(placement.sectionId&&!section||placement.subId&&(!Array.isArray(section?.subs)||!findSection(section.subs,placement.subId))))return {error:'Choose an available section.'};
    const cards=Array.isArray(target.raw.cards)?target.raw.cards:[];
    const seen=new Set(cards.flatMap(card=>isRecord(card)&&typeof card.front==='string'&&typeof card.back==='string'?[JSON.stringify([card.front.trim(),card.back.trim()])]:[]));
    const additions:Record<string,unknown>[]=[];
    let total=0;
    for(const card of command.cards){
      const front=card.front.trim(),back=card.back.trim(),key=JSON.stringify([front,back]);total+=key.length;if(total>1000000)return {error:'Import a smaller batch.'};
      if(seen.has(key))continue;
      seen.add(key);additions.push({id:crypto.randomUUID(),front,back,...(placement?.sectionId?{secId:placement.sectionId}:{}),...(placement?.subId?{subId:placement.subId}:{})});
    }
    return additions.length?updateDeck({cards:[...cards,...additions]}):{error:'All of these pairs already exist in this deck.'};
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
    if(command.beforeCardId!==undefined){
      if(previous||(!ownedDesktop&&(target.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(target.raw.id)))||target.cards.some(entry=>entry.status!=='identified'))return {error:'Choose an unpublished deck and a new card to insert.'};
      const index=cards.findIndex(row=>isRecord(row)&&row.id===command.beforeCardId);
      if(index<0)return {error:'The insertion position is no longer available.'};
      return updateDeck({cards:[...cards.slice(0,index),card,...cards.slice(index)],keepOrder:true});
    }
    const nextCards = previous ? cards.map(record => record === previous.raw ? card : record) : [...cards, card];
    const result=updateDeck({ cards: nextCards });
    return 'snapshot' in result&&result.snapshot&&command.cardId?{snapshot:retireEditedCardQuestions(snapshot,result.snapshot,command.deckId,command.cardId)}:result;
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
