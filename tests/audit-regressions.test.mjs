import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

for (const path of ['index.html', 'mobile/index.html']) {
  const html = fs.readFileSync(path, 'utf8');
  test(`${path}: inline JavaScript parses`, () => {
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      if (/\bsrc\s*=|type\s*=\s*["'](?:application\/ld\+json|application\/json|module)/i.test(match[1])) continue;
      new vm.Script(match[2]);
    }
  });
  test(`${path}: cloud writes reject a changed revision and keep local edits`, async () => {
    const begin = html.indexOf('            function pushStateToCloud(immediate) {');
    const end = html.indexOf('\n            // A debounced write', begin);
    assert.ok(begin > 0 && end > begin);
    const saved = new Map();
    let rows = [];
    const query = { update() { return this; }, eq() { return this; }, async select() { return { data: rows, error: null }; } };
    const context = vm.createContext({ Promise, JSON, Date, Error, setTimeout, clearTimeout,
      console: { error() {} }, supabaseClient: { from: () => query },
      localStorage: { setItem: (k,v) => saved.set(k,v), removeItem: k => saved.delete(k) }, render() {} });
    vm.runInContext(`let currentUser = {id:'a'}, cloudSyncTimer = null, cloudWriteQueue = Promise.resolve(true), cloudRevision = 'old', cloudSyncFailed = false, lastSyncedAt = null, state = {tasks:[{id:'local'}]}; const STORE_CLOUD_REVISION='revision', STORE_DIRTY='dirty';\n${html.slice(begin,end)}\nglobalThis.run = pushStateToCloud; globalThis.inspect = () => ({cloudSyncFailed, state, cloudRevision});`, context);
    assert.equal(await context.run(true), false);
    assert.equal(context.inspect().cloudSyncFailed, true);
    assert.equal(context.inspect().state.tasks[0].id, 'local');
    assert.equal(context.inspect().cloudRevision, 'old');
    rows = [{updated_at:'new'}];
    assert.equal(await context.run(true), true);
    assert.equal(context.inspect().cloudRevision, 'new');
    assert.equal(saved.get('revision'), 'new');
  });
  test(`${path}: chat requests newest messages and restores chronological order`, () => {
    const start = html.indexOf('async function chatLoadMessages()');
    const code = html.slice(start, html.indexOf('\n            }', start));
    assert.match(code, /order\('created_at', \{ ascending: false \}\)/);
    assert.match(code, /data\.reverse\(\)/);
    const result = Array.from({length: 250}, (_,i) => i + 1).sort((a,b) => b-a).slice(0,200).reverse();
    assert.equal(result[0], 51); assert.equal(result.at(-1), 250);
  });
}

for (const path of ['index.html', 'mobile/index.html']) {
  test(`${path}: cloud load does not merge a different account's decks`, async () => {
    const html = fs.readFileSync(path, 'utf8');
    const begin = html.indexOf('            async function loadCloudState() {');
    const end = html.indexOf('\n            // Debounced by default', begin);
    const memory = new Map([['owner','a'], ['updated','0']]);
    const cloud = { settings: {}, flashcardDecks: [{ id:'b', cards:['B'] }] };
    const query = { select() {return this}, eq() {return this}, async maybeSingle() {return {data:{state:cloud,updated_at:'2025-01-01T00:00:00Z'}, error:null}} };
    const c = vm.createContext({ Promise, Date, JSON, Number, console, supabaseClient:{from:()=>query},
      localStorage:{ getItem:k=>memory.get(k) ?? null, setItem:(k,v)=>memory.set(k,v), removeItem:k=>memory.delete(k) },
      sanitizeState:x=>x, fcResetDeckSyncTracker(){}, render(){}, blankState:()=>({settings:{},flashcardDecks:[]}) });
    vm.runInContext(`let currentUser={id:'b'}, stateOwnerId='a', state={settings:{},flashcardDecks:[{id:'a',cards:['private']}]}, cloudRevision=null, cloudSyncFailed=false, cloudResolutionPending=true, lastSyncedAt=null; const STORE='state',STORE_USER_ID='owner',STORE_UPDATED_AT='updated',STORE_CLOUD_REVISION='revision',STORE_DIRTY='dirty'; function fcMergeStudyStates(base,other){return {...base,flashcardDecks:[...base.flashcardDecks,...other.flashcardDecks]}} function pushStateToCloud(){throw Error('unexpected push')}\n${html.slice(begin,end)}\nglobalThis.run=loadCloudState; globalThis.inspect=()=>state;`, c);
    await c.run();
    assert.deepEqual(Array.from(c.inspect().flashcardDecks, x => x.id), ['b']);
  });
}
