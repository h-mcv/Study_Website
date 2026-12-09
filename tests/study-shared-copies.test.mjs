import assert from 'node:assert/strict';
import test from 'node:test';
import { assessSharedCopy } from '../preview/src/features/flashcards/shared-copy-assessment.ts';
import { createStudySharedCopies } from '../preview/src/data/study-shared-copies.ts';

const accountId = 'owned';
const metadata = {
  id: '00000000-0000-0000-0000-000000000001', owner_id: accountId, topic: 'Arithmetic',
  subject_name: 'Maths', deck_id: 'deck-a', updated_at: '2025-01-03T03:00:00Z'
};
const cards = [
  { front: ' Two  plus two ', back: 'Four' },
  { front: 'Three plus three', back: 'Old answer' },
  { front: 'Only in backup', back: 'Answer' },
  { front: '' }
];
const account = {
  settings: {}, subjects: [{ id: 'maths', name: 'Maths' }],
  flashcardDecks: [{
    id: 'deck-a', topic: 'Arithmetic', subjectId: 'maths',
    cards: [{ id: 'card-a', front: 'Two plus two', back: 'four' }, { id: 'card-b', front: 'Three plus three', back: 'Six' }]
  }]
};

test('assessment separates missing cards from conflicting current content and preserves both copies', () => {
  const source = { deckId: 'deck-a', subject: 'Maths', topic: 'Arithmetic' };
  const before = structuredClone(account);
  assert.deepEqual(assessSharedCopy(source, cards, account), {
    target: 'identified', counts: { matching: 1, sourceOnly: 1, different: 1, unreadable: 1 }
  });
  assert.equal(assessSharedCopy({ ...source, deckId: null }, cards, account).target, 'identified');
  assert.equal(assessSharedCopy({ ...source, deckId: 'other-id' }, cards, account).target, 'ambiguous');
  assert.equal(assessSharedCopy(source, cards, { ...account, flashcardDeckTombstones: { 'deck-a': 1 } }).target, 'deleted');
  assert.equal(assessSharedCopy(source, cards, { ...account, flashcardDecks: [...account.flashcardDecks, ...account.flashcardDecks] }).target,
    'ambiguous');
  assert.deepEqual(account, before);
});

test('assessment detects edited stable cards, tombstoned title matches and incomplete destinations', () => {
  const source = { deckId: null, subject: 'Maths', topic: 'Arithmetic' };
  const copied = [{ id: 'card-a', front: 'An older prompt', back: 'Four' }];
  assert.deepEqual(assessSharedCopy(source, copied, account).counts, {
    matching: 0, sourceOnly: 0, different: 1, unreadable: 0
  });
  assert.equal(assessSharedCopy(source, copied, { ...account, flashcardDeckTombstones: { 'deck-a': 1 } }).target, 'deleted');
  const [deck] = account.flashcardDecks;
  assert.equal(assessSharedCopy(source, copied, { ...account, flashcardDecks: [{ ...deck, _flashcardCardsMissing: true }] }).target,
    'ambiguous');
});

function fixture(respond, writer) {
  let state = { status: 'account', accountId, cloud: { status: 'ready', ownerId: accountId, revision: '2025-01-03T03:00:00Z', snapshot: account } };
  const listeners = new Set();
  const calls = [];
  const service = createStudySharedCopies({
    from(table) {
      return { select(columns) {
        const request = { table, columns, filters: [] };
        calls.push(request);
        const query = {
          eq(key, value) { request.filters.push(['eq', key, value]); return query; },
          lt(key, value) { request.filters.push(['lt', key, value]); return query; },
          order() { return query; },
          limit(count) { request.limit = count; return query; },
          abortSignal(signal) { request.signal = signal; return query; },
          async then(resolve, reject) { return Promise.resolve(respond(request)).then(resolve, reject); },
          async maybeSingle() { request.single = true; return respond(request); }
        };
        return query;
      } };
    }
  }, {
    getSnapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  }, writer);
  return {
    service, calls,
    change(next) {
      state = next;
      for (const listener of listeners) listener();
    }
  };
}

test('owner filters and verified handles govern both source types', async () => {
  const snapshot = { cards, unknown: 'retain' };
  const { service, calls } = fixture(request => {
    const data = request.table === 'community_decks' ? metadata : { ...metadata, created_at: metadata.updated_at };
    return { data: request.single ? { ...data, snapshot, deck_snapshot: snapshot } : [data], error: null };
  });
  const page = await service.list('community');
  const entry = page.entries[0];
  assert.deepEqual(calls[0].filters, [['eq', 'owner_id', accountId]]);
  assert.equal(calls[0].limit, 11);
  assert.equal(calls[0].columns.includes('snapshot'), false);
  assert.deepEqual(await service.inspect({ ...entry }), { status: 'blocked' });
  assert.deepEqual(await service.list('legacy', entry), { status: 'blocked' });
  const selected = await service.inspect(entry);
  assert.equal(selected.status, 'ready');
  assert.deepEqual(calls[1].filters, [['eq', 'owner_id', accountId], ['eq', 'id', entry.id]]);
  assert.deepEqual(JSON.parse(service.export(selected.inspection)).snapshot, snapshot);

  const older = await service.list('legacy');
  assert.equal(older.entries[0].deckId, null);
  assert.equal(calls[2].columns.includes('share_code'), false);
  assert.equal((await service.inspect(older.entries[0])).inspection.comparison.target, 'identified');
  assert.equal(calls[3].table, 'shared_flashcard_sets');
});

test('a foreign row, stale source revision and account change cannot expose saved payloads', async () => {
  let finish;
  let mode = 'foreign';
  const { service, calls, change } = fixture(request => {
    if (!request.single) return { data: [mode === 'foreign' ? { ...metadata, owner_id: 'foreign' } : metadata], error: null };
    if (mode === 'hold') return new Promise(resolve => { finish = resolve; });
    return { data: { ...metadata, updated_at: '2025-01-04T03:00:00Z', snapshot: { cards } }, error: null };
  });
  assert.deepEqual(await service.list('community'), { status: 'invalid' });
  mode = 'stale';
  const entry = (await service.list('community')).entries[0];
  assert.deepEqual(await service.inspect(entry), { status: 'invalid' });
  mode = 'hold';
  const pending = service.inspect(entry);
  change({ status: 'guest' });
  assert.equal(calls.at(-1).signal.aborted, true);
  finish({ data: { ...metadata, snapshot: { cards } }, error: null });
  assert.deepEqual(await pending, { status: 'cancelled' });
});

test('shared-copy recovery checks the owned row again and uses the same revision-guarded account writer',async()=>{
 const raw={cards:[{front:'Recovered prompt',back:'Recovered answer'}]};
 let current=raw, writes=0, saved;
 const {service,calls}=fixture(request=>({data:request.single?{...metadata,snapshot:current}:[metadata],error:null}),{async commit(revision,change){
  writes++;assert.equal(revision,'2025-01-03T03:00:00Z');
  const result=change(account);
  if(result.error)return {status:'rejected',message:result.error};
  saved=result.snapshot;
  return {status:'saved',revision:'2025-01-03T03:01:00Z',snapshot:saved};
 }});
 const listed=await service.list('community');
 const selected=(await service.inspect(listed.entries[0])).inspection;
 assert.equal(selected.canRestore,true);
 assert.equal((await service.restore({...selected},'Recovered','maths')).status,'unavailable');
 current={cards:[{front:'Changed',back:'Answer'}]};
 assert.equal((await service.restore(selected,'Recovered','maths')).status,'conflict');
 assert.equal(writes,0);
 current=raw;
 assert.equal((await service.restore(selected,'Recovered','maths')).status,'saved');
 assert.equal(writes,1);
 assert.deepEqual(calls.at(-1).filters,[['eq','owner_id',accountId],['eq','id',metadata.id]]);
 assert.deepEqual(saved.flashcardDecks[0],account.flashcardDecks[0]);
 assert.equal(saved.flashcardDecks[1].isPrivate,true);
 assert.equal(saved.flashcardDecks[1].cards[0].front,'Recovered prompt');
 assert.equal((await service.restore(selected,'Again','maths')).status,'unavailable');
});
