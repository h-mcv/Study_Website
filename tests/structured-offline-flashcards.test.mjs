import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { applyFlashcardCommand } from '../preview/src/features/flashcards/flashcard-commands.ts';
import { readStudyDecks } from '../preview/src/features/flashcards/backup-decks.ts';
import { buildStructuredCard, readCardFields } from '../preview/src/features/flashcards/structured-card-editor.ts';
import { queueOfflineDeckEdit, readOfflineDeckEdits, reconcileOfflineDeckEdits } from '../preview/src/features/flashcards/offline-deck-edits.ts';

const revision = '2027-01-03T11:00:00.123400+00:00';
const source = { settings: {}, tasks: [{ id: 'existing' }], flashcardDecks: [{
  id: 'deck', topic: 'Chemistry', isPrivate: true,
  sections: [{ id: 'section', name: 'Matter', subs: [{ id: 'sub', name: 'Properties', custom: true }] }],
  cards: [{ id: 'first', front: 'Water', back: 'H₂O' }, { id: 'second', front: 'Helium', back: 'He' }]
}] };

test('structured forms match the legacy list, timeline and info cards', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const start = page.indexOf('function fcLines(t)');
  const end = page.indexOf('function fcBackHtml(card)', start);
  const legacy = runInNewContext(page.slice(start, end) + '\nfcBuildCard', {
    FC_TYPES: { list: {}, timeline: {}, info: {} }
  });
  const fixtures = [
    { type: 'list', text: 'First\nSecond', ordered: true },
    { type: 'timeline', text: '1914 - First event\nSecond event', ordered: false },
    { type: 'info', text: '# Heading\n- Main point\n  - Supporting point', ordered: false }
  ];
  for (const row of fixtures) {
    const expected = legacy({ ...row, front: 'Prompt' }).card;
    const result = buildStructuredCard({ ...readCardFields(), format: row.type, front: 'Prompt', back: row.text, ordered: row.ordered });
    assert.deepEqual(result.card, JSON.parse(JSON.stringify(expected)));
  }
});

test('section placement, reordering and drawing append preserve legacy identities and data', () => {
  const base = structuredClone(source);
  const original = base.flashcardDecks[0].cards[0];
  Object.assign(original, { type: 'graph', data: { board: { theme: 'old', shapes: [
    { id: 'original-shape', t: 'rect', x: 10, y: 10, h: 12, w: 12, compatibility: true }
  ] }, notes: 'Original notes', unknown: { retain: true } } });
  const next = applyFlashcardCommand(base, {
    kind: 'save-card', deckId: 'deck', cardId: 'first', front: 'Water diagram', back: 'Notes',
    fields: { ...readCardFields(original), additions: [{ id: 'new-shape', t: 'line', x1: 1, y1: 2, x2: 3, y2: 4, color: '#ffffff', sw: 3 }] },
    placement: { sectionId: 'section', subId: 'sub' }
  }).snapshot;
  const card = next.flashcardDecks[0].cards[0];
  assert.equal(card.id, 'first');
  assert.equal(card.secId, 'section');
  assert.equal(card.subId, 'sub');
  assert.equal(card.data.board.shapes[0], original.data.board.shapes[0]);
  assert.equal(card.data.board.theme, 'old');
  assert.deepEqual(card.data.unknown, { retain: true });
  assert.equal(original.data.board.shapes.length, 1);
  const reordered = applyFlashcardCommand(next, { kind: 'move-card', deckId: 'deck', cardId: 'first', step: 1 }).snapshot;
  assert.deepEqual(reordered.flashcardDecks[0].cards.map(item => item.id), ['second', 'first']);
  const renamed = applyFlashcardCommand(reordered, { kind: 'save-section', deckId: 'deck', parentId: 'section', id: 'sub', name: 'States' }).snapshot;
  assert.deepEqual(renamed.flashcardDecks[0].sections[0].subs[0], { id: 'sub', name: 'States', custom: true });
  assert.ok(applyFlashcardCommand(next, { kind: 'save-card', deckId: 'deck', front: 'Invalid', back: 'Invalid',
    placement: { sectionId: 'wrong', subId: 'sub' } }).error);
});

test('music extract metadata and trims retain the existing recording and analysis details', () => {
  const raw = { id: 'track', type: 'music-extract', front: 'Identify the instrument', back: 'Strings', data: {
    audioPath: 'owner/original.mp3', audioName: 'Original', startSeconds: 4, endSeconds: 15, durationSeconds: 16,
    pieceTitle: 'Piece', composer: 'Composer', analysis: [{ heading: 'Sound', points: [{ text: 'Strings', subs: [] }] }],
    acceptedAnswers: ['Strings'], uncertainties: ['Check pitch']
  } };
  const fields = readCardFields(raw);
  assert.equal(fields.start, '4');
  const trimmed = buildStructuredCard({ ...fields, start: '5.25', end: '12' }, raw).card;
  assert.equal(trimmed.data.audioPath, raw.data.audioPath);
  assert.equal(trimmed.data.analysis, raw.data.analysis);
  assert.equal(trimmed.data.startSeconds, 5.25);
  assert.ok(buildStructuredCard({ ...fields, start: '16', end: '17' }, raw).error);
  const study = readStudyDecks({ settings: {}, flashcardDecks: [{ id: 'music', topic: 'Music', cards: [{ ...raw, ...trimmed }] }] });
  assert.equal(study.decks[0].cards[0].answer.kind, 'music');
  assert.equal(study.decks[0].cards[0].answer.end, 12);
});

test('offline drafts accept unrelated remote changes, refuse changed or deleted decks and acknowledge a repeated receipt', () => {
  const initial = queueOfflineDeckEdit('a', revision, source, null, snapshot =>
    applyFlashcardCommand(snapshot, { kind: 'rename-deck', deckId: 'deck', topic: 'Matter' }));
  assert.ok(initial.draft);
  const updated = queueOfflineDeckEdit('a', revision, source, initial.draft, snapshot =>
    applyFlashcardCommand(snapshot, { kind: 'save-card', deckId: 'deck', cardId: 'first', front: 'Water molecule', back: 'H₂O' }));
  assert.equal(updated.draft.edits[0].base.topic, 'Chemistry');
  assert.equal(updated.draft.edits[0].next.cards[0].id, 'first');
  assert.equal(updated.draft.edits[0].next.cards[0].front, 'Water molecule');
  assert.equal(readOfflineDeckEdits(updated.draft, 'another account'), null);
  const cloud = { ...source, tasks: [{ id: 'remote-task' }] };
  const reconciled = reconcileOfflineDeckEdits(cloud, updated.draft);
  assert.equal(reconciled.status, 'ready');
  assert.equal(reconciled.snapshot.tasks[0].id, 'remote-task');
  assert.equal(reconcileOfflineDeckEdits(reconciled.snapshot, updated.draft).status, 'already-saved');
  assert.equal(reconcileOfflineDeckEdits({ ...cloud, flashcardDeckTombstones: { deck: Date.now() } }, updated.draft).status, 'conflict');
  assert.equal(reconcileOfflineDeckEdits({ ...cloud, flashcardDecks: [{ ...source.flashcardDecks[0], topic: 'Remote edit' }] }, updated.draft).status, 'conflict');
  const newDraft = queueOfflineDeckEdit('a', revision, source, null, snapshot =>
    applyFlashcardCommand(snapshot, { kind: 'create-deck', subjectId: '', topic: 'New', front: 'Question', back: 'Answer' })).draft;
  assert.equal(reconcileOfflineDeckEdits({ ...source, flashcardDecks: [...source.flashcardDecks,
    { ...newDraft.edits[0].next, id: 'different-id' }] }, newDraft).status, 'conflict');
});


test('private deck deletion preserves other domains and writes a monotonic legacy tombstone',()=>{
 const base=structuredClone(source);
 base.flashcardDecks[0]._syncUpdatedAt=Date.now()+10000;
 base.flashcardFolders=[{id:'folder',deckIds:['deck','other'],custom:true}];
 base.flashcardLearning={reviewHistory:[{deckId:'deck',cardId:'first'}]};
 const next=applyFlashcardCommand(base,{kind:'delete-deck',deckId:'deck'}).snapshot;
 assert.deepEqual(next.flashcardDecks,[]);
 assert.ok(next.flashcardDeckTombstones.deck>base.flashcardDecks[0]._syncUpdatedAt);
 assert.deepEqual(next.flashcardFolders,[{id:'folder',deckIds:['other'],custom:true}]);
 assert.equal(next.flashcardLearning,base.flashcardLearning);
 assert.equal(base.flashcardDecks.length,1);
 assert.ok(applyFlashcardCommand({...base,settings:{communityPublishedIds:['deck']}},{kind:'delete-deck',deckId:'deck'}).error);
 assert.ok(applyFlashcardCommand({...base,flashcardFolders:[{id:'bad'}]},{kind:'delete-deck',deckId:'deck'}).error);
 assert.ok(queueOfflineDeckEdit('a',revision,base,null,s=>applyFlashcardCommand(s,{kind:'delete-deck',deckId:'deck'})).error);
});
test('card deletion is scoped and bulk import skips exact pairs without replacing IDs',()=>{
 const base=structuredClone(source);
 const removed=applyFlashcardCommand(base,{kind:'delete-card',deckId:'deck',cardId:'first'}).snapshot;
 assert.deepEqual(removed.flashcardDecks[0].cards.map(c=>c.id),['second']);
 assert.equal(base.flashcardDecks[0].cards.length,2);
 const result=applyFlashcardCommand(base,{kind:'import-terms',deckId:'deck',cards:[{front:' Water ',back:'H₂O'},{front:'Oxygen',back:'O₂'},{front:'Oxygen',back:'O₂'}],placement:{sectionId:'section',subId:'sub'}});
 const cards=result.snapshot.flashcardDecks[0].cards;
 assert.equal(cards.length,3);assert.equal(cards[0],base.flashcardDecks[0].cards[0]);assert.equal(cards[2].secId,'section');assert.equal(cards[2].subId,'sub');assert.equal(cards[2].front,'Oxygen');
 assert.ok(applyFlashcardCommand(base,{kind:'import-terms',deckId:'deck',cards:[{front:'Water',back:''}]}).error);
});

test('all seven card types survive creation, individual editing and typed player projection',()=>{
 const owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const basic=readCardFields();
 const recording={audioPath:owner+'/sample.mp3',audioName:'Sample.mp3',durationSeconds:30};
 const line={id:'axis',t:'line',x1:20,y1:30,x2:170,y2:30,color:'#335CFF',sw:2};
 const rows=[
  {format:'term',front:'Term prompt',back:'Definition'},
  {format:'list',front:'List prompt',back:'First\nSecond',ordered:true},
  {format:'timeline',front:'Timeline prompt',back:'1914 - First event\n1915 - Second event'},
  {format:'info',front:'Info prompt',back:'# Heading\n- Main point\n  - Supporting point'},
  {format:'graph',front:'Graph prompt',back:'Label x',additions:[line]},
  {format:'music-set-work',front:'Piece',piece:'Piece',composer:'Composer',back:'# Tempo\n- Andante',recording},
  {format:'music-extract',front:'Extract prompt',piece:'Piece',composer:'Composer',back:'# Texture\n- Solo opening',recording,start:'2',end:'20',accepted:'Solo',marking:'Identify texture.'}
 ];
 const cards=rows.map((row,index)=>{
  const built=buildStructuredCard({...basic,...row});
  assert.ok(built.card,row.format+': '+built.error);
  return {...built.card,id:'c'+index,custom:'retain'};
 });
 let state={settings:{},subjects:[{id:'m',name:'Music'}],flashcardDecks:[{id:'all',subjectId:'m',topic:'Formats',isPrivate:true,keepOrder:true,cards}]};
 const kinds=['term','list','timeline','info','graph','music','music'];
 for(let i=0;i<cards.length;i++){
  const raw=state.flashcardDecks[0].cards[i],fields=readCardFields(raw);
  assert.ok(fields,rows[i].format);
  const updated=fields.format==='music-set-work'?{...fields,piece:'Edited piece'}:fields.format==='music-extract'?{...fields,marking:'Edited marking notes'}:{...fields,front:fields.front+' edited'};
  const result=applyFlashcardCommand(state,{kind:'save-card',deckId:'all',cardId:raw.id,front:updated.front,back:updated.back,fields:updated});
  assert.ok(result.snapshot,rows[i].format+': '+result.error);
  state=result.snapshot;
  const stored=state.flashcardDecks[0].cards[i];
  assert.equal(stored.id,raw.id);
  assert.equal(stored.custom,'retain');
  if(raw.data?.audioPath)assert.equal(stored.data.audioPath,raw.data.audioPath);
  const deck=readStudyDecks(state).decks[0];
  assert.equal(deck.cards[i].answer.kind,kinds[i]);
  if(fields.format==='graph')assert.deepEqual(deck.cards[i].answer.board.shapes,[line]);
  if(fields.format==='music-extract')assert.equal(deck.cards[i].answer.end,20);
 }
 assert.deepEqual(readStudyDecks(state).decks[0].cards.map(card=>card.answer.kind),kinds);
});
