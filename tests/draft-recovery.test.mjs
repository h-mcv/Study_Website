import assert from 'node:assert/strict';
import test from 'node:test';
import { createDraftRecovery } from '../preview/src/features/flashcards/draft-recovery.ts';
import { inspectLegacyDraft } from '../preview/src/features/flashcards/legacy-draft-inspection.ts';

function session(status) {
  let state = status;
  const listeners = new Set();
  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(next) {
      state = next;
      for (const listener of listeners) listener();
    }
  };
}

test('switching identity during a draft read discards the old result and closes the late database', async () => {
  const auth = session({ status: 'account', accountId: 'account-a' });
  const open = {};
  let closed = 0;
  const recovery = createDraftRecovery(auth, {
    indexedDB: { open: () => open },
    storage: { get length() { assert.fail('Cancelled read must skip fallback storage'); } }
  });
  const pending = recovery.reviewAccount('history');
  assert.equal(recovery.getSnapshot().status, 'loading');
  auth.change({ status: 'account-loading' });
  assert.equal(recovery.getSnapshot().status, 'locked');
  auth.change({ status: 'account', accountId: 'account-b' });
  await pending;
  open.result = { close() { closed++; } };
  open.onsuccess();
  assert.equal(closed, 1);
  assert.deepEqual(recovery.getSnapshot(), { status: 'idle' });
  recovery.close();
});

test('restoring a listed manual backup preserves stable IDs and copies unknown fields', async () => {
  const auth = session({ status: 'account', accountId: 'account-a' });
  const snapshot = {
    _backupId: 'manual-1',
    _backupUserId: 'account-a',
    subjectId: 'history',
    mode: 'manual',
    topic: 'Revision',
    cards: [{ id: 'card-1', front: 'Question', back: 'Answer', setting: { order: 1 } }]
  };
  const raw = JSON.stringify(snapshot);
  const recovery = createDraftRecovery(auth, {
    storage: { length: 1, key: () => 'fc-draft-backup:manual-1', getItem: () => raw }
  });
  await recovery.reviewAccount('history');
  recovery.restore('another-backup');
  assert.equal(recovery.getSnapshot().status, 'review');
  recovery.restore(snapshot._backupId);
  const state = recovery.getSnapshot();
  assert.equal(state.status, 'editor');
  assert.deepEqual(state.draft, snapshot);
  state.draft.cards[0].setting.order = 2;
  recovery.back();
  assert.deepEqual(recovery.getSnapshot().drafts[0].snapshot, snapshot);

  auth.change({ status: 'guest' });
  await recovery.reviewAccount('history');
  assert.equal(recovery.getSnapshot().status, 'idle');
  await recovery.reviewUnowned('history');
  assert.deepEqual(recovery.getSnapshot(), { status: 'review', drafts: [], partial: true, unowned: true });
  recovery.close();
});

test('structured draft inspection preserves raw media while previewing only validated inline raster images', () => {
  const png = 'data:image/png;base64,' + btoa('\x89PNG\r\n\x1a\n');
  const snapshot = {
    mode: 'infoimage', topic: 'Graph practice', notesText: 'Saved private notes',
    cards: [{ id: 'existing', type: 'graph', front: 'Saved graph', board: { shapes: [{ id: 'curve' }] } }],
    reviewCards: [{ id: 'candidate', front: 'Review text', back: 'Answer' }],
    images: [
      { name: 'Raster', dataUrl: png, originalMetadata: 'keep' },
      { name: 'External', dataUrl: 'https://other.example.test/image.png' },
      { name: 'Vector', dataUrl: 'data:image/svg+xml;base64,' + btoa('<svg/>') },
      { name: 'Mislabeled', dataUrl: 'data:image/png;base64,' + btoa('<svg/>') },
      { name: 'Corrupt', dataUrl: 'data:image/png;base64,===A' },
      { name: 'Oversized', dataUrl: 'data:image/png;base64,' + 'A'.repeat(4_000_000) }
    ]
  };
  const backup = { id: 'saved-backup', savedAt: 5, snapshot };
  const before = structuredClone(backup);
  const inspection = inspectLegacyDraft(backup);
  assert.equal(inspection.id, 'saved-backup');
  assert.equal(inspection.notes, 'Saved private notes');
  assert.equal(inspection.cards[0].parts, 1);
  assert.equal(inspection.reviewedCards[0].front, 'Review text');
  assert.deepEqual(inspection.images.map(image => image.url), [png, null, null, null, null, null]);
  assert.deepEqual(backup, before);
  assert.equal(inspectLegacyDraft({ ...backup, snapshot: { mode: 'unknown', images: snapshot.images } }), null);
});

test('reviewed manual drafts append private text copies through the guarded writer and preserve backups',async()=>{
  const base={settings:{},subjects:[{id:'history'}],flashcardDecks:[],unknown:{keep:true}};
  const auth=session({status:'account',accountId:'account-a',cloud:{status:'ready',ownerId:'account-a',revision:'rev',snapshot:base}});
  const original={_backupId:'manual',_backupUserId:'account-a',_backupSavedAt:1,subjectId:'history',mode:'manual',topic:'Recovered',cards:[{id:'old',front:'Question',back:'Answer',metadata:{keep:true}}]};
  let raw=JSON.stringify(original),writes=0,output;
  const recovery=createDraftRecovery(auth,{storage:{length:1,key:()=> 'fc-draft-backup:manual',getItem:()=>raw}},{async commit(revision,change){
    assert.equal(revision,'rev');writes++;
    const result=change(base);if(result.error)return {status:'rejected',message:result.error};
    output=result.snapshot;return {status:'saved',revision:'next',snapshot:output};
  }});
  await recovery.reviewAccount('history');recovery.restore('manual');
  raw=JSON.stringify({...original,_backupSavedAt:2});
  assert.equal((await recovery.saveManualCopy('Recovered',[{front:'Question',back:'Answer'}])).ok,false);
  assert.equal(writes,0);
  await recovery.reviewAccount('history');recovery.restore('manual');
  assert.equal((await recovery.saveManualCopy('Recovered',[{front:'Edited',back:'Answer'}])).ok,true);
  assert.equal(writes,1);
  assert.equal(output.flashcardDecks[0].isPrivate,true);
  assert.equal(output.flashcardDecks[0].cards[0].front,'Edited');
  assert.notEqual(output.flashcardDecks[0].cards[0].id,'old');
  assert.deepEqual(output.unknown,base.unknown);
  assert.equal(JSON.parse(raw).cards[0].front,'Question');
  auth.change({status:'guest'});
  assert.equal((await recovery.saveManualCopy('Again',[{front:'Question',back:'Answer'}])).ok,false);
  assert.equal(writes,1);recovery.close();
});

test('structured recovery copies validated list and graph cards without external media or overwriting data',async()=>{
  const {copyStructuredDraft}=await import('../preview/src/features/flashcards/draft-copy.ts');
  const snapshot={settings:{},subjects:[{id:'history'}],flashcardDecks:[],keep:true};
  const cards=[{id:'old-list',type:'list',front:'List',back:'Two',data:{items:['One','Two'],ordered:true}},
    {id:'old-graph',type:'graph',front:'Curve',back:'Notes',board:{shapes:[{id:'old-line',t:'line',x1:0,y1:0,x2:10,y2:10,color:'#000000'}]}}];
  const result=copyStructuredDraft(snapshot,'history','Recovered',cards);
  assert.equal(result.snapshot.flashcardDecks[0].isPrivate,true);
  assert.deepEqual(result.snapshot.flashcardDecks[0].cards[0].data.items,['One','Two']);
  assert.equal(result.snapshot.flashcardDecks[0].cards[1].data.board.shapes[0].t,'line');
  assert.notEqual(result.snapshot.flashcardDecks[0].cards[1].id,'old-graph');
  assert.equal(result.snapshot.keep,true);
  assert.equal(cards[1].board.shapes[0].id,'old-line');
  assert.ok(copyStructuredDraft(snapshot,'history','Unsafe',[{type:'graph',front:'Graph',board:{shapes:[{t:'image',src:'https://example.test/foreign.png',x:0,y:0,w:1,h:1}]}}]).error);
  assert.ok(copyStructuredDraft(result.snapshot,'history','Recovered',cards).error);
  assert.ok(copyStructuredDraft(snapshot,'history','Audio',[{type:'music-extract',front:'Question',back:'Answer'}]).error);
});
