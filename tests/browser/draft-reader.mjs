import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const result = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: {
      entry: fileURLToPath(new URL('../../preview/src/data/legacy-draft-reader.ts', import.meta.url)),
      formats: ['es']
    }
  }
});
const [bundle] = result;
const module = bundle.output.find(asset => asset.type === 'chunk');
assert.ok(module);

const browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
try {
  const page = await browser.newPage();
  const origin = 'https://drafts.example.test';
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === origin + '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Draft fixture</title>' });
    if (url === origin + '/legacy-draft-reader.js') {
      return route.fulfill({ contentType: 'application/javascript', body: module.code });
    }
    return route.abort();
  });
  await page.goto(origin);
  const proof = await page.evaluate(async () => {
    const { readLegacyDrafts } = await import('/legacy-draft-reader.js');
    const storage = localStorage;
    const dbName = 'studyWebsiteFlashcardDrafts';
    const subject = 'fixture-subject';
    const owner = 'fixture-account';
    const row = (id, tag, savedAt, topic = id) => ({
      _backupId: id, _backupUserId: tag, subjectId: subject, _backupSavedAt: savedAt,
      topic, cards: [{ id: 'legacy-card', front: 'Fixture prompt', back: 'Fixture answer' }]
    });
    const read = (scope, signal = new AbortController().signal) =>
      readLegacyDrafts({ indexedDB, storage }, subject, scope, signal);

    const olderFallback = row('fallback-only', owner, 1);
    storage.setItem('fc-draft-backup:fallback-only', JSON.stringify(olderFallback));
    const missingDb = await read({ accountId: owner });
    const afterMissingRead = await indexedDB.databases();

    await new Promise((resolve, reject) => {
      const open = indexedDB.open(dbName, 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore('drafts', { keyPath: '_backupId' }).createIndex('subjectId', 'subjectId');
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('drafts', 'readwrite');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
        const drafts = tx.objectStore('drafts');
        drafts.put(row('duplicate', owner, 2, 'Older in IndexedDB'));
        drafts.put(row('legacy-unsigned', undefined, 7));
        drafts.put(row('foreign', 'other-account', 8));
        drafts.put({ ...row('other-subject', owner, 9), subjectId: 'other-subject' });
      };
    });
    storage.setItem('fc-draft-backup:duplicate', JSON.stringify(row('duplicate', owner, 3, 'Newer fallback')));
    storage.setItem('fc-draft-backup:broken', '{');
    const owned = await read({ accountId: owner });
    const unowned = await read({ reviewUnowned: true });
    const controller = new AbortController();
    const pending = read({ accountId: owner }, controller.signal);
    controller.abort();
    const cancelled = await pending;
    const retained = await new Promise((resolve, reject) => {
      const open = indexedDB.open(dbName);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const query = db.transaction('drafts', 'readonly').objectStore('drafts').getAll();
        query.onsuccess = () => { db.close(); resolve(query.result); };
        query.onerror = () => { db.close(); reject(query.error); };
      };
    });
    return { missingDb, afterMissingRead, owned, unowned, cancelled, retained,
      corruptedFallback: storage.getItem('fc-draft-backup:broken') };
  });

  assert.equal(proof.missingDb.status, 'ready');
  assert.deepEqual(proof.missingDb.drafts.map(draft => draft.id), ['fallback-only']);
  assert.deepEqual(proof.afterMissingRead, []);
  assert.equal(proof.owned.status, 'partial');
  assert.equal(proof.owned.unreadable, 1);
  assert.deepEqual(proof.owned.drafts.map(draft => draft.id), ['duplicate', 'fallback-only']);
  assert.equal(proof.owned.drafts[0].snapshot.topic, 'Newer fallback');
  assert.equal(proof.owned.drafts[0].snapshot.cards[0].id, 'legacy-card');
  assert.deepEqual(proof.unowned.drafts.map(draft => draft.id), ['legacy-unsigned']);
  assert.deepEqual(proof.cancelled, { status: 'cancelled' });
  assert.equal(proof.retained.length, 4);
  assert.equal(proof.retained.find(row => row._backupId === 'duplicate').topic, 'Older in IndexedDB');
  assert.equal(proof.corruptedFallback, '{');
  console.log('Verified legacy draft recovery, account boundaries and read-only behaviour in Chromium.');
} finally {
  await browser.close();
}
