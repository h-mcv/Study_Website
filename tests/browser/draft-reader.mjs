import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

async function bundleFixture(entry) {
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      lib: { entry: fileURLToPath(new URL(entry, import.meta.url)), formats: ['es'] }
    }
  });
  const module = bundle.output.find(asset => asset.type === 'chunk');
  assert.ok(module);
  return module.code;
}

async function openFixture(context, entry, mount) {
  const code = await bundleFixture(entry);
  const page = await context.newPage();
  page.on('pageerror', error => console.error(error));
  page.setDefaultTimeout(5000);
  const origin = 'https://drafts.example.test';
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === origin + '/') {
      const mountMarkup = mount ? '<div id="app"></div><script type="module" src="/fixture.js"></script>' : '';
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Draft fixture</title>' + mountMarkup });
    }
    if (url === origin + '/fixture.js') return route.fulfill({ contentType: 'application/javascript', body: code });
    return route.abort();
  });
  await page.goto(origin);
  return page;
}

async function checkEditor(browser) {
  const context = await browser.newContext();
  try {
    const page = await openFixture(context, './fixtures/draft-recovery-editor.tsx', true);
    const peer = await openFixture(context, './fixtures/draft-recovery-editor.tsx', false);
    await page.getByText('Waiting for the study session.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Find my drafts' }).count(), 0);
    const backups = await page.evaluate(() => {
      const key = id => 'fc-draft-backup:' + id;
      const make = (_backupId, _backupUserId, topic, type = 'term') => ({
        _backupId, _backupUserId, _backupSavedAt: 1, subjectId: 'fixture-subject', mode: 'manual', topic,
        cards: [{ id: 'existing-card', type, front: topic + ' prompt', back: topic + ' answer', legacyField: true }]
      });
      const rows = [
        make('manual-a', 'fixture-a', 'First account'),
        make('graph-a', 'fixture-a', 'Legacy graph', 'graph'),
        make('manual-b', 'fixture-b', 'Second account'),
        make('unowned', undefined, 'Untagged draft')
      ];
      const entries = rows.map(row => [key(row._backupId), JSON.stringify(row)]);
      for (const [storageKey, value] of entries) localStorage.setItem(storageKey, value);
      return entries;
    });
    await page.getByRole('button', { name: 'Verify fixture account' }).click();
    await page.getByRole('button', { name: 'Find my drafts' }).click();
    await page.getByRole('button', { name: 'Restore First account' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Restore Second account' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Restore Untagged draft' }).count(), 0);
    await page.getByRole('button', { name: 'Restore Legacy graph' }).click();
    await page.getByRole('alert').filter({ hasText: /needs the existing flashcard editor/ }).waitFor();
    await page.getByRole('button', { name: 'Back to backups' }).click();
    await page.getByRole('button', { name: 'Restore First account' }).click();
    assert.equal(await page.getByRole('textbox', { name: 'Topic' }).inputValue(), 'First account');
    assert.equal(await page.getByRole('textbox', { name: 'Front' }).inputValue(), 'First account prompt');
    assert.equal(await page.getByRole('textbox', { name: 'Back' }).inputValue(), 'First account answer');
    await page.getByRole('textbox', { name: 'Front' }).fill('Temporary edit');

    await peer.evaluate(() => localStorage.setItem('draft-recovery-fixture:account', 'fixture-b'));
    await page.getByRole('textbox', { name: 'Front' }).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Find my drafts' }).click();
    await page.getByRole('button', { name: 'Restore Second account' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Restore First account' }).count(), 0);

    await page.getByRole('button', { name: 'Review unowned backups' }).click();
    await page.getByText(/These backups have no account tag/).waitFor();
    await page.getByRole('button', { name: 'Restore Untagged draft' }).click();
    assert.equal(await page.getByRole('textbox', { name: 'Topic' }).inputValue(), 'Untagged draft');
    assert.equal(await page.getByRole('button', { name: 'Restore Second account' }).count(), 0);
    await peer.evaluate(() => localStorage.removeItem('draft-recovery-fixture:account'));
    await page.getByRole('textbox', { name: 'Topic' }).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Review unowned backups' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Find my drafts' }).count(), 0);
    assert.deepEqual(await page.evaluate(entries => entries.map(([key]) => [key, localStorage.getItem(key)]), backups), backups);
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
try {
  const page = await openFixture(browser, '../../preview/src/data/legacy-draft-reader.ts', false);
  const proof = await page.evaluate(async () => {
    const { readLegacyDrafts } = await import('/fixture.js');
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
  await page.close();
  await checkEditor(browser);
  console.log('Verified React editor restoration, cross-tab account switching and explicit unowned recovery in Chromium.');
} finally {
  await browser.close();
}
