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
    let revision = null;
    const calls = [];
    const context = vm.createContext({ Promise, JSON, Date, Error, setTimeout, clearTimeout,
      console: { error() {} }, supabaseClient: { async rpc(name, args) { calls.push({name, args}); return { data: revision, error: null }; } },
      localStorage: { setItem: (k,v) => saved.set(k,v), removeItem: k => saved.delete(k) }, render() {} });
    vm.runInContext(`let currentUser = {id:'a'}, cloudSyncTimer = null, cloudWriteQueue = Promise.resolve(true), cloudRevision = 'old', cloudSyncFailed = false, lastSyncedAt = null, state = {tasks:[{id:'local'}]}; const STORE_CLOUD_REVISION='revision', STORE_DIRTY='dirty';\n${html.slice(begin,end)}\nglobalThis.run = pushStateToCloud; globalThis.inspect = () => ({cloudSyncFailed, state, cloudRevision});`, context);
    assert.equal(await context.run(true), false);
    assert.equal(context.inspect().cloudSyncFailed, true);
    assert.equal(context.inspect().state.tasks[0].id, 'local');
    assert.equal(context.inspect().cloudRevision, 'old');
    revision = 'new';
    assert.equal(await context.run(true), true);
    assert.equal(context.inspect().cloudRevision, 'new');
    assert.equal(saved.get('revision'), 'new');
    assert.equal(calls[0].name, 'save_study_state');
    assert.equal(calls[0].args.p_user_id, 'a');
    assert.equal(calls[0].args.p_expected_updated_at, 'old');
  });
  test(`${path}: chat requests newest messages and restores chronological order`, () => {
    const start = html.indexOf('async function chatLoadMessages()');
    const code = html.slice(start, html.indexOf('\n            }', start));
    assert.match(code, /order\('id', \{ ascending: false \}\)/);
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

for (const path of ['index.html', 'mobile/index.html']) {
  test(`${path}: paging retains history and avoids rerender on an unchanged poll`, async () => {
    const html = fs.readFileSync(path, 'utf8');
    const begin = html.indexOf('            async function chatLoadMessages() {');
    const end = html.indexOf('\n            // ------------------------------------------------------------------', begin);
    const all = Array.from({length: 250}, (_, i) => ({ id:i+1 }));
    let renders = 0;
    function query() { let before = Infinity; return {
      select(){return this}, eq(){return this}, lt(_field, n){before=n;return this}, order(){return this},
      async limit(n){ return {data: all.filter(x=>x.id<before).slice().reverse().slice(0,n), error:null}; }
    }; }
    const c = vm.createContext({ Promise, Map, Array, console, document:{getElementById:()=>null},
      supabaseClient:{from:query}, chatMarkRoomRead(){}, chatResolveImageUrls:async()=>{}, render(){renders++}, toast(){} });
    vm.runInContext(`let chatActiveRoomId='room', chatMessages=null, chatHasOlder=false, chatLoadingOlder=false;\n${html.slice(begin,end)}\nglobalThis.latest=chatLoadMessages; globalThis.older=chatLoadOlderMessages; globalThis.inspect=()=>({chatMessages,chatHasOlder});`,c);
    await c.latest(); assert.equal(c.inspect().chatMessages.length, 200);
    assert.equal(c.inspect().chatMessages[0].id, 51); assert.equal(c.inspect().chatHasOlder,true);
    await c.latest(); assert.equal(renders,1);
    await c.older(); assert.equal(c.inspect().chatMessages.length,250);
    assert.equal(c.inspect().chatMessages[0].id,1); assert.equal(c.inspect().chatHasOlder,false);
    await c.latest(); assert.equal(c.inspect().chatMessages.length,250);
  });
}

for (const path of ['index.html', 'mobile/index.html']) {
  test(`${path}: failed sync stops sign-out and retains local data`, async () => {
    const html = fs.readFileSync(path, 'utf8');
    const begin = html.indexOf('            async function signOutOfCloud() {');
    const end = html.indexOf('\n            // Runs once right after sign-in',begin);
    const removed = []; let signedOut = false;
    const c = vm.createContext({ Promise, clearTimeout, console,
      localStorage:{removeItem:k=>removed.push(k)}, supabaseClient:{auth:{async signOut(){signedOut=true}}},
      toast(){}, render(){}, blankState:()=>({}) });
    vm.runInContext(`let cloudSyncTimer=null, cloudSyncFailed=true, cloudWriteQueue=Promise.resolve(false), currentUser={id:'a'}, state={tasks:[1]}; const STORE='s',STORE_UPDATED_AT='t',STORE_USER_ID='u',STORE_CLOUD_REVISION='r',STORE_DIRTY='d'; async function pushStateToCloud(){return false};\n${html.slice(begin,end)}\nglobalThis.run=signOutOfCloud;`, c);
    await c.run(); assert.equal(signedOut,false); assert.deepEqual(removed,[]);
  });
}

for (const path of ['index.html', 'mobile/index.html']) {
  test(`${path}: cloud recovery does not replace edits made during its fetch`, async () => {
    const html = fs.readFileSync(path, 'utf8');
    const begin = html.indexOf('            async function useCloudSyncCopy() {');
    const end = html.indexOf('\n            function accountSettingsRowHtml()', begin);
    let complete, started; const pending = new Promise(resolve=>{complete=resolve}); const fetchStarted = new Promise(resolve=>{started=resolve}); const writes=[];
    const query = { select(){return this}, eq(){return this}, maybeSingle(){started(); return pending} };
    const c = vm.createContext({ Promise, JSON, Date, Error, console:{error(){}}, clearTimeout,
      confirm:()=>true, supabaseClient:{from:()=>query}, localStorage:{setItem:(k,v)=>writes.push([k,v]),removeItem(){}},
      sanitizeState:x=>x, render(){}, toast(){}, fcResetDeckSyncTracker(){} });
    vm.runInContext(`let currentUser={id:'a'}, cloudSyncFailed=true, cloudSyncTimer=null, cloudWriteQueue=Promise.resolve(), state={tasks:['first']}, stateOwnerId='a', cloudRevision='old', lastSyncedAt=null; const STORE='s',STORE_UPDATED_AT='t',STORE_USER_ID='u',STORE_CLOUD_REVISION='r',STORE_DIRTY='d';\n${html.slice(begin,end)}\nglobalThis.run=useCloudSyncCopy; globalThis.edit=()=>state.tasks.push('new'); globalThis.inspect=()=>state;`,c);
    const running=c.run(); await fetchStarted; c.edit();
    complete({data:{state:{tasks:['cloud']},updated_at:'2025-01-01'},error:null}); await running;
    assert.deepEqual(Array.from(c.inspect().tasks),['first','new']); assert.equal(writes.length,0);
  });
}
