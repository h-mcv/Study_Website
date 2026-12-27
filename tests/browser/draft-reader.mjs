import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

async function bundleFixture(entry) {
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': JSON.stringify('production'), __STUDY_SITE_VARIANT__: JSON.stringify('lc'), __STUDY_DESIGN_PREVIEW__: 'false' },
    build: {
      write: false,
      rolldownOptions: { output: { codeSplitting: false } },
      lib: { entry: fileURLToPath(new URL(entry, import.meta.url)), formats: ['es'] }
    }
  });
  const module = bundle.output.find(asset => asset.type === 'chunk');
  assert.ok(module);
  const styles=bundle.output.filter(asset=>asset.type==='asset'&&asset.fileName.endsWith('.css')).map(asset=>Buffer.from(asset.source).toString('utf8')).join('\n');
  return {code:module.code,styles};
}

async function openFixture(context, entry, mount) {
  const {code,styles} = await bundleFixture(entry);
  const page = await context.newPage();
  page.on('pageerror', error => console.error(error));
  page.setDefaultTimeout(5000);
  const origin = 'https://drafts.example.test';
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === origin + '/') {
      const mountMarkup = mount ? '<link rel="stylesheet" href="/fixture.css"><div id="app"></div><script type="module" src="/fixture.js"></script>' : '';
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Draft fixture</title>' + mountMarkup });
    }
    if (url === origin + '/fixture.css') return route.fulfill({ contentType: 'text/css', body: styles });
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
    await page.evaluate(() => {
      const painter = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        this.canvas.dataset.rasterPainted = String(image.naturalWidth);
        return painter.call(this, image, ...args);
      };
    });
    await page.getByText('Waiting for the study session.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Find my drafts' }).count(), 0);
    const { entries: backups, photo: savedPhoto } = await page.evaluate(async () => {
      const key = id => 'fc-draft-backup:' + id;
      const raster = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlYkAAAAASUVORK5CYII=';
      const make = (_backupId, _backupUserId, topic, type = 'term') => ({
        _backupId, _backupUserId, _backupSavedAt: 1, subjectId: 'fixture-subject', mode: 'manual', topic,
        cards: [{ id: 'existing-card', type, front: topic + ' prompt', back: topic + ' answer', legacyField: true }]
      });
      const rows = [
        make('manual-a', 'fixture-a', 'First account'),
        {
          ...make('graph-a', 'fixture-a', 'Legacy graph', 'graph'),
          cards: [{ id: 'existing-graph', type: 'graph', front: 'Saved curve', board: { shapes: [
            { id: 'existing-shape', t: 'line', x1: 15, y1: 40, x2: 120, y2: 40, color: '#2563eb', sw: 6 },
            { id: 'image', t: 'image', src: 'https://external.example.test/graph.png' },
            { id: 'inline-image', t: 'image', src: raster, x: 200, y: 200, w: 60, h: 40 }
          ] } }]
        },
        make('manual-b', 'fixture-b', 'Second account'),
        make('unowned', undefined, 'Untagged draft')
      ];
      const entries = rows.map(row => [key(row._backupId), JSON.stringify(row)]);
      for (const [storageKey, value] of entries) localStorage.setItem(storageKey, value);
      const photo = {
        ...make('photo-a', 'fixture-a', 'Saved photos'),
        mode: 'image',
        cards: [],
        images: [
          { name: 'Source photo', dataUrl: raster },
          { name: 'External image', dataUrl: 'https://external.example.test/blocked.png' }
        ]
      };
      await new Promise((resolve, reject) => {
        const open = indexedDB.open('studyWebsiteFlashcardDrafts');
        open.onupgradeneeded = () => {
          open.result.createObjectStore('drafts', { keyPath: '_backupId' }).createIndex('subjectId', 'subjectId');
        };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('drafts', 'readwrite');
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => { db.close(); reject(tx.error); };
          tx.objectStore('drafts').put(photo);
        };
      });
      return { entries, photo };
    });
    await page.getByRole('button', { name: 'Verify fixture account' }).click();
    await page.getByRole('button', { name: 'Find my drafts' }).click();
    await page.getByRole('button', { name: 'Restore First account' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Restore Second account' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Restore Untagged draft' }).count(), 0);
    await page.getByRole('button', { name: 'Restore Legacy graph' }).click();
    await page.getByText('3 saved diagram elements.').waitFor();
    await page.getByText('Saved curve').waitFor();
    await page.getByRole('button', { name: 'View diagram' }).click();
    await page.getByText('1 saved element is available in the existing player.').waitFor();
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.rasterPainted === '1');
    await page.waitForFunction(() => {
      const ink = document.querySelector('canvas')?.getContext('2d')?.getImageData(45, 40, 1, 1).data;
      return ink?.[0] === 37 && ink[1] === 99 && ink[2] === 235;
    });
    await page.getByRole('button', { name: 'Back to backups' }).click();
    await page.getByRole('button', { name: 'Restore Saved photos' }).click();
    await page.getByText('External image is available in the existing editor.').waitFor();
    assert.equal(await page.getByRole('img').count(), 0);
    await page.getByRole('button', { name: 'View Source photo' }).click();
    await page.getByRole('img', { name: 'Source photo' }).waitFor();
    await page.waitForFunction(() => document.querySelector('img')?.naturalWidth === 1);
    assert.equal(await page.getByRole('button', { name: 'View External image' }).count(), 0);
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
    assert.equal(await page.getByRole('button', { name: 'Restore Saved photos' }).count(), 0);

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
    const retainedPhoto = await page.evaluate(() => new Promise((resolve, reject) => {
      const open = indexedDB.open('studyWebsiteFlashcardDrafts');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const request = db.transaction('drafts', 'readonly').objectStore('drafts').get('photo-a');
        request.onsuccess = () => { db.close(); resolve(request.result); };
        request.onerror = () => { db.close(); reject(request.error); };
      };
    }));
    assert.deepEqual(retainedPhoto, savedPhoto);
  } finally {
    await context.close();
  }
}

async function checkConcurrentSettings(browser) {
  const context = await browser.newContext();
  try {
    const first = await openFixture(context, './fixtures/study-settings.ts', false);
    const second = await openFixture(context, './fixtures/study-settings.ts', false);
    const raw = await readFile(new URL('../fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');
    const original = JSON.parse(raw);
    const account = 'fixture-account';
    const initial = '2025-01-02T00:00:00.123400+00:00';
    const saved = '2025-01-02T00:00:00.123401+00:00';
    let row = { user_id: account, updated_at: initial, state: original };
    const attempts = [];
    for (const page of [first, second]) {
      await page.route('https://drafts.example.test/fixture-state**', route => {
        const request = route.request();
        if (request.method() === 'GET') {
          assert.equal(new URL(request.url()).searchParams.get('account'), account);
          return route.fulfill({ json: row });
        }
        assert.equal(request.method(), 'POST');
        const { name, input } = request.postDataJSON();
        assert.equal(name, 'save_study_state');
        assert.equal(input.p_user_id, account);
        attempts.push(input);
        if (input.p_expected_updated_at !== row.updated_at) return route.fulfill({ json: { data: null, error: null } });
        row = { ...row, updated_at: saved, state: input.p_state };
        return route.fulfill({ json: { data: saved, error: null } });
      });
      const state = await page.evaluate(async () => (await import('/fixture.js')).loaded());
      assert.equal(state.status, 'account');
      assert.equal(state.cloud.revision, initial);
    }

    const winner = await first.evaluate(async () => (await import('/fixture.js')).save('expanded'));
    assert.deepEqual(winner, { status: 'saved', revision: saved });
    const stale = await second.evaluate(async () => (await import('/fixture.js')).save('collapsed'));
    assert.deepEqual(stale, { status: 'conflict' });
    const retry = await second.evaluate(async () => (await import('/fixture.js')).save('collapsed'));
    assert.deepEqual(retry, { status: 'blocked', reason: 'reload' });
    assert.deepEqual(attempts.map(attempt => attempt.p_expected_updated_at), [initial, initial]);
    assert.deepEqual(row.state, { ...original, settings: { ...original.settings, sidebarMode: 'expanded' } });

    const refreshed = await second.evaluate(async () => {
      const { loaded, refresh } = await import('/fixture.js');
      if (!refresh()) throw new Error('Expected a verified refresh');
      return loaded();
    });
    assert.equal(refreshed.cloud.revision, saved);
    assert.equal(refreshed.cloud.snapshot.settings.sidebarMode, 'expanded');
    assert.equal(attempts.length, 2);

    await first.evaluate(payload => {
      localStorage.setItem('simple-study-v1', payload);
      localStorage.setItem('simple-study-v1:userId', 'fixture-account');
      localStorage.setItem('simple-study-v1:dirty', '1');
    }, raw);
    const blocked = await second.evaluate(async () => (await import('/fixture.js')).save('collapsed'));
    assert.deepEqual(blocked, { status: 'blocked', reason: 'local' });
    assert.equal(attempts.length, 2);
    assert.equal(await second.evaluate(() => localStorage.getItem('simple-study-v1')), raw);

    await context.setOffline(true);
    const offline = await second.evaluate(async () => (await import('/fixture.js')).waitForStatus('account-offline'));
    assert.equal(offline.status, 'account-offline');
    assert.equal(offline.local.sync.dirty, true);
    assert.equal(Object.hasOwn(offline, 'cloud'), false);
    assert.deepEqual(await second.evaluate(async () => (await import('/fixture.js')).save('collapsed')),
      { status: 'blocked', reason: 'session' });
    await context.setOffline(false);
    const reconnected = await second.evaluate(async () => (await import('/fixture.js')).waitForStatus('account'));
    assert.equal(reconnected.status, 'account');
    assert.equal(reconnected.cloud.revision, saved);
    assert.equal(reconnected.local.sync.dirty, true);
    assert.equal(await second.evaluate(() => localStorage.getItem('simple-study-v1')), raw);
    assert.equal(attempts.length, 2);
  } finally {
    await context.close();
  }
}

async function checkGuestImport(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    const raw = await readFile(new URL('../fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');
    let remote = null;
    let submissions = 0;
    await page.route('https://drafts.example.test/fixture-state**', route => {
      if (route.request().method() === 'GET') {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(remote) });
      }
      submissions++;
      const { name, input } = route.request().postDataJSON();
      assert.equal(name, 'save_study_state');
      assert.equal(input.p_user_id, 'fixture-account');
      assert.equal(input.p_expected_updated_at, null);
      assert.equal(remote, null);
      remote = { user_id: input.p_user_id, updated_at: '2025-01-03T00:00:00Z', state: input.p_state };
      return route.fulfill({ json: { data: remote.updated_at, error: null } });
    });
    await page.evaluate(async payload => {
      localStorage.setItem('simple-study-v1', payload);
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountGuestImport(container);
    }, raw);
    const review = page.getByRole('button', { name: 'Review guest work' });
    const confirm = page.getByRole('button', { name: 'Copy guest work to this account' });
    await review.click();
    await confirm.waitFor();
    assert.equal(submissions, 0);
    await page.getByText('View the browser copy').click();
    await page.getByText(/Fixture Arithmetic/).waitFor();
    await page.getByRole('button', { name: 'Cancel review' }).click();
    await confirm.waitFor({ state: 'detached' });
    assert.equal(submissions, 0);

    await review.click();
    await confirm.click();
    await page.getByRole('status').filter({ hasText: 'Guest work copied.' }).waitFor();
    assert.equal(submissions, 1);
    const expected = JSON.parse(raw);
    expected.flashcardDecks.forEach(deck => { deck.isPrivate = true; });
    assert.deepEqual(remote.state, expected);
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1')), raw);
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1:userId')), null);
    await page.getByRole('button', { name: 'Refresh account' }).click();
    await page.getByText(/This account already has saved work/).waitFor();
    await review.click();
    assert.equal(await confirm.count(), 0);
    assert.equal(submissions, 1);
  } finally {
    await page.close();
  }
}

async function checkSavedReview(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    const raw = await readFile(new URL('../fixtures/legacy-review-state.json', import.meta.url), 'utf8');
    const cloud = JSON.parse(raw);
    cloud.flashcardLearning.savedSessions[0].pendingAnswer = 'Account copy answer.';
    cloud.flashcardDecks[0].aiQuiz.questions.push({
      id: 'timeline', type: 'timeline', question: 'Restore the timeline order',
      taskData: { timelineItems: ['First event', 'Second event'] },
      sourceRefs: [{ deckId: 'legacy-deck', cardId: 'legacy-card' }]
    });
    cloud.flashcardLearning.savedSessions.push({
      id: 'timeline-session', scopeLabel: 'Timeline practice', scopeDeckIds: ['legacy-deck'], queueIds: ['timeline'],
      timelineQuestionId: 'timeline', timelineOrder: ['Second event', 'First event'], index: 0
    });
    cloud.flashcardDecks[0].aiQuiz.questions.push({
      id: 'drawing', type: 'diagram_draw', question: 'Draw the relationship',
      sourceRefs: [{ deckId: 'legacy-deck', cardId: 'legacy-card' }]
    });
    cloud.flashcardLearning.savedSessions.push({
      id: 'drawing-session', scopeLabel: 'Diagram practice', scopeDeckIds: ['legacy-deck'], queueIds: ['drawing'],
      diagramAnswerBoardQuestionId: 'drawing', diagramDescription: 'Stored drawing explanation', index: 0,
      diagramAnswerBoard: { shapes: [{ t: 'text', x: 20, y: 30, text: 'Stored axis label' }] }
    });
    await page.route('https://drafts.example.test/fixture-state**', route => {
      assert.equal(route.request().method(), 'GET');
      return route.fulfill({ json: {
        user_id: 'fixture-account', updated_at: '2025-01-03T00:00:00Z', state: cloud
      } });
    });
    await page.evaluate(async payload => {
      localStorage.setItem('simple-study-v1', payload);
      localStorage.setItem('simple-study-v1:userId', 'fixture-account');
      localStorage.setItem('simple-study-v1:dirty', '1');
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountSavedReview(container);
    }, raw);
    const open = page.getByRole('button', { name: 'Open Arithmetic practice' });
    const answer = page.getByRole('textbox', { name: 'Saved answer' });
    await page.getByText('Partial backup needs recovery.').waitFor();
    assert.equal(await page.getByRole('button', { name: /Partial backup/ }).count(), 0);
    await page.getByText('View unlinked answer').click();
    assert.equal(await page.getByRole('textbox', { name: 'Unlinked answer' }).inputValue(),
      'Keep with the removed question.');
    assert.equal(await page.getByText('What is two plus two?').count(), 0);
    await open.click();
    await page.getByText('Question 2 of 2').waitFor();
    await page.getByText('What is two plus two?').waitFor();
    assert.equal(await answer.inputValue(), 'The answer is four.');
    assert.equal(await answer.getAttribute('readonly'), '');
    await page.getByRole('button', { name: 'Account copy' }).click();
    await open.click();
    assert.equal(await answer.inputValue(), 'Account copy answer.');
    await page.getByRole('button', { name: 'Back to saved sessions' }).click();
    await page.getByRole('button', { name: 'Open Timeline practice' }).click();
    assert.deepEqual(await page.getByRole('list', { name: 'Saved timeline order' }).getByRole('listitem').allTextContents(),
      ['Second event', 'First event']);
    await page.getByRole('button', { name: 'Back to saved sessions' }).click();
    await page.getByRole('button', { name: 'Open Diagram practice' }).click();
    await page.getByRole('img', { name: 'Saved drawing' }).waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Saved explanation' }).inputValue(),
      'Stored drawing explanation');
    assert.equal(await page.getByText('Drawing text',{exact:true}).count(),0);
    assert.ok((await page.getByRole('img',{name:'Saved drawing'}).getAttribute('aria-description')).includes('Stored axis label'));
    await page.evaluate(async () => (await import('/fixture.js')).signOutFixture());
    await page.getByText('No readable study copy is available.').waitFor();
    assert.equal(await answer.count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1')), raw);
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1:dirty')), '1');
  } finally {
    await page.close();
  }
}

async function checkSelectiveGuestImport(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    const raw = await readFile(new URL('../fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8');
    const guest = JSON.parse(raw);
    const target = {
      settings: { theme: 'dark', communityPublishedIds: ['existing'] },
      subjects: guest.subjects,
      flashcardDecks: [{ id: 'existing', subjectId: guest.subjects[0].id, topic: 'Account deck', cards: [{ id: 'account-card' }] }]
    };
    const revision = '2025-01-03T00:00:00.123400Z';
    let remote = { state: target, user_id: 'fixture-account', updated_at: revision };
    let requests = 0;
    await page.route('https://drafts.example.test/fixture-state**', route => {
      if (route.request().method() === 'GET') return route.fulfill({ json: remote });
      requests++;
      const { name, input } = route.request().postDataJSON();
      assert.equal(name, 'save_study_state');
      assert.equal(input.p_expected_updated_at, revision);
      assert.equal(input.p_user_id, 'fixture-account');
      remote = { ...remote, state: input.p_state, updated_at: '2025-01-03T00:00:00.123401Z' };
      return route.fulfill({ json: { data: remote.updated_at, error: null } });
    });
    await page.evaluate(async payload => {
      localStorage.setItem('simple-study-v1', payload);
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountGuestImport(container);
    }, raw);
    await page.getByRole('button', { name: 'Review guest work' }).click();
    const healthy = page.getByRole('checkbox', { name: 'Fixture Arithmetic' });
    const copy = page.getByRole('button', { name: 'Copy selected flashcard decks' });
    await healthy.waitFor();
    assert.equal(await healthy.isChecked(), false);
    assert.equal(await copy.isDisabled(), true);
    await page.getByText('Fixture Recovery stays on this browser.').waitFor();
    await healthy.check();
    assert.equal(requests, 0);
    await copy.click();
    await page.getByRole('status').filter({ hasText: 'Guest work copied.' }).waitFor();
    assert.equal(requests, 1);
    assert.deepEqual(remote.state, { ...target, flashcardDecks: [...target.flashcardDecks, { ...guest.flashcardDecks[0], isPrivate: true }] });
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1')), raw);
  } finally {
    await page.close();
  }
}

async function checkReviewWithMarking(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    const snapshot = JSON.parse(await readFile(new URL('../fixtures/legacy-review-state.json', import.meta.url), 'utf8'));
    snapshot.flashcardDecks[0].aiQuiz.questions[1].answer = 'Four';
    const startingRevision = '2025-01-03T00:00:00.123400Z';
    let remote = { state: snapshot, user_id: 'fixture-account', updated_at: startingRevision };
    let writes = 0;
    await page.route('https://drafts.example.test/fixture-state**', route => {
      if (route.request().method() === 'GET') return route.fulfill({ json: remote });
      writes++;
      const { name, input } = route.request().postDataJSON();
      assert.equal(name, 'save_study_state');
      assert.equal(input.p_expected_updated_at, startingRevision);
      assert.equal(input.p_user_id, 'fixture-account');
      remote = { ...remote, state: input.p_state, updated_at: '2025-01-03T00:00:00.123401Z' };
      return route.fulfill({ json: { data: remote.updated_at, error: null } });
    });
    let marks = 0;
    await page.route('https://drafts.example.test/fixture-ai-chat', route => {
      const { contents } = route.request().postDataJSON();
      assert.equal(JSON.parse(contents[0].parts[0].text).studentAnswer, 'The answer is four.');
      const text = marks++ === 0 ? '{"score":"90"}' : JSON.stringify({ score: 0.96, feedback: 'Correct', missing: [] });
      return route.fulfill({ json: { candidates: [{ content: { parts: [{ text }] } }] } });
    });
    await page.evaluate(async () => {
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountReviewWithMarking(container);
    });
    const open = page.getByRole('button', { name: 'Open Arithmetic practice' });
    const mark = page.getByRole('button', { name: 'Mark saved answer' });
    const save = page.getByRole('button', { name: 'Save review result' });
    await open.click();
    await mark.click();
    await page.getByRole('status').filter({ hasText: /A usable mark is unavailable/ }).waitFor();
    assert.equal(await save.count(), 0);
    assert.equal(writes, 0);
    await mark.click();
    await page.getByText('Practice score 96%').waitFor();
    assert.equal(writes, 0);
    await save.click();
    await page.getByRole('status').filter({ hasText: 'Review saved.' }).waitFor();
    assert.equal(writes, 1);
    assert.equal(remote.state.flashcardLearning.reviewHistory.at(-1).questionId, 'question-current');
    await page.getByRole('button', { name: 'Refresh account copy' }).click();
    await open.click();
    await page.getByText('This question already has a saved result.').waitFor();
    assert.equal(await mark.count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1')), null);
  } finally {
    await page.close();
  }
}

async function checkAdaptiveFeed(browser){
 const page=await openFixture(browser,'./fixtures/study-settings.ts',false);
 try{
  const {applyStoredStudyCommand}=await import('../../preview/src/features/flashcards/stored-study-commands.ts');
  const sessionId='11111111-1111-4111-8111-111111111111';
  const base={settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Define speed',back:'Distance per unit time'}],aiQuiz:{questions:[{id:'q',type:'definition',question:'Define speed',answer:'Distance per unit time',objective:'Definition of speed',sourceRefs:[{deckId:'d',cardId:'c'}],rubric:['Distance','Per unit time']}]}}]};
  const started=applyStoredStudyCommand(base,{kind:'start-bank',sessionId,deckIds:['d'],mode:'mixed',aiFeed:true});
  assert.ok(started.snapshot,started.error);
  let remote={state:started.snapshot,user_id:'fixture-account',updated_at:'2025-01-03T00:00:00.123400Z'},writes=0,marks=0,generations=0;
  let releaseSlow;const slow=new Promise(resolve=>{releaseSlow=resolve;});
  await page.route('https://drafts.example.test/fixture-state**',route=>{
   if(route.request().method()==='GET')return route.fulfill({json:remote});
   const {name,input}=route.request().postDataJSON();
   assert.equal(name,'save_study_state');assert.equal(input.p_user_id,'fixture-account');assert.equal(input.p_expected_updated_at,remote.updated_at);
   writes++;remote={...remote,state:input.p_state,updated_at:'2025-01-03T00:00:00.'+String(123400+writes)+'Z'};
   return route.fulfill({json:{data:remote.updated_at,error:null}});
  });
  await page.route('https://drafts.example.test/fixture-ai-chat',async route=>{
   const input=JSON.parse(route.request().postDataJSON().contents[0].parts[0].text);
   let response;
   if('studentAnswer' in input){
    marks++;
    assert.equal(input.sourceMaterial[0].answer,'Distance per unit time');
    if(marks===3)await slow;
    response=marks===1?{score:'1',feedback:'Wrong type',missing:[]}:{score:1,feedback:'Correct definition.',missing:[]};
   }else{
    generations++;
    assert.equal(input.sources[0].key,'s1');
    assert.equal(input.sources[0].material,'Distance per unit time');
    response={questions:[{objective:'Identify quantities used to describe speed',type:'short',question:'Which quantities are related in the definition of speed?',answer:'Distance and time',choices:[],rubric:['Distance','Time'],acceptedAnswers:[],rationale:'The definition relates distance to time.',dimension:'understanding',sourceKeys:[generations===1?'invented':'s1']}]};
   }
   await route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]}});
  });
  await page.evaluate(async id=>{const container=document.createElement('main');document.body.append(container);(await import('/fixture.js')).mountAdaptiveFeed(container,id);},sessionId);
  const mark=page.getByRole('button',{name:'Mark and save with AI'});
  await page.getByLabel('Your answer').fill('Distance per unit time');
  await mark.click();
  await page.getByText('AI marking unavailable. You can compare and self-grade instead.',{exact:true}).waitFor();
  assert.equal(writes,0);
  await mark.click();
  await page.getByRole('heading',{name:'Saved result · 100%'}).waitFor();
  assert.equal(writes,1);
  assert.equal(remote.state.flashcardLearning.reviewHistory[0].score,1);
  await page.getByRole('button',{name:'Continue review'}).click();
  await page.getByText('The AI could not return a valid batch. No questions were saved.',{exact:true}).waitFor();
  assert.equal(writes,1);
  await page.getByRole('button',{name:'Continue review'}).click();
  await page.getByRole('heading',{name:'Which quantities are related in the definition of speed?'}).waitFor();
  assert.equal(writes,2);
  assert.equal(remote.state.flashcardLearning.savedSessions[0].id,sessionId);
  assert.equal(remote.state.flashcardLearning.savedSessions[0].totalAnswered,1);
  assert.equal(remote.state.flashcardDecks[0].aiQuiz.questions.length,2);
  await page.getByLabel('Your answer').fill('Distance and time');
  await mark.click();
  await page.getByRole('button',{name:'Cancel marking'}).waitFor();
  await page.evaluate(async()=>{(await import('/fixture.js')).signOutFixture();});
  releaseSlow();
  await page.getByText('Adaptive account unavailable.',{exact:true}).waitFor();
  assert.equal(writes,2);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
 }finally{await page.close();}
}

async function checkDiagramFeed(browser){
 const page=await openFixture(browser,'./fixtures/study-settings.ts',false);
 try{
  const {applyStoredStudyCommand}=await import('../../preview/src/features/flashcards/stored-study-commands.ts');
  const sessionId='11111111-1111-4111-8111-111111111111';
  const board={shapes:[{id:'x',t:'line',x1:80,y1:520,x2:900,y2:520,color:'#2356a8',sw:4},{id:'y',t:'line',x1:80,y1:520,x2:80,y2:70,color:'#2356a8',sw:4},{id:'l1',t:'text',x:850,y:560,text:'Quantity',color:'#2356a8',fs:20},{id:'l2',t:'text',x:10,y:30,text:'Price',color:'#2356a8',fs:20}]};
  const sourceRefs=[{deckId:'d',cardId:'c'}];
  const base={settings:{},subjects:[{id:'e',name:'Economics'}],flashcardDecks:[{id:'d',subjectId:'e',topic:'Graphs',cards:[{id:'c',type:'graph',front:'Draw the graph',back:'Label the axes',data:{board,notes:'Label both axes'}}],aiQuiz:{questions:[{id:'q1',type:'diagram_label',question:'Name the axes',answer:'Label the axes correctly.',taskData:{labelTargets:[{shapeId:'l1',label:'Quantity'},{shapeId:'l2',label:'Price'}]},sourceRefs},{id:'q2',type:'diagram_draw',question:'Draw the axes',answer:'Draw and label both axes.',taskData:{requireDescription:true},sourceRefs}]}}]};
  const started=applyStoredStudyCommand(base,{kind:'start-bank',sessionId,deckIds:['d'],mode:'mixed'});
  assert.ok(started.snapshot,started.error);
  let remote={state:started.snapshot,user_id:'fixture-account',updated_at:'2025-01-03T00:00:00.123400Z'},writes=0,marks=0;
  await page.route('https://drafts.example.test/fixture-state**',route=>{
   if(route.request().method()==='GET')return route.fulfill({json:remote});
   const {name,input}=route.request().postDataJSON();assert.equal(name,'save_study_state');assert.equal(input.p_expected_updated_at,remote.updated_at);
   writes++;remote={...remote,state:input.p_state,updated_at:'2025-01-03T00:00:00.'+String(123400+writes)+'Z'};
   return route.fulfill({json:{data:remote.updated_at,error:null}});
  });
  await page.route('https://drafts.example.test/fixture-ai-chat',route=>{
   const body=route.request().postDataJSON(),parts=body.contents[0].parts;
   assert.equal(parts.length,3);assert.equal(body.preferProvider,undefined);
   assert.equal(JSON.parse(parts[0].text).studentDescription,'Both axes should be labelled.');
   assert.equal(parts[1].inlineData.mimeType,'image/jpeg');assert.equal(parts[2].inlineData.mimeType,'image/jpeg');
   assert.match(parts[1].inlineData.data,/^\/9j\//);assert.match(parts[2].inlineData.data,/^\/9j\//);
   assert.notEqual(parts[1].inlineData.data,parts[2].inlineData.data);
   assert.ok(parts[1].inlineData.data.length+parts[2].inlineData.data.length<=150000);
   const response=marks++===0?{score:'bad',feedback:'Invalid',missing:[]}:{score:0.6,feedback:'Add the axis labels.',missing:['Quantity','Price']};
   return route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]}});
  });
  await page.evaluate(async id=>{const container=document.createElement('main');document.body.append(container);(await import('/fixture.js')).mountAdaptiveFeed(container,id);},sessionId);
  const review=page.getByRole('region',{name:'Saved diagram question'});
  await review.getByRole('heading',{name:'Name the axes'}).waitFor();
  assert.equal(await review.getByText('Drawing text',{exact:true}).count(),0);
  const labelDescription=await review.getByRole('img',{name:'Saved drawing'}).getAttribute('aria-description');
  assert.ok(labelDescription.includes('[1]')&&labelDescription.includes('[2]'));
  assert.ok(!labelDescription.includes('Quantity')&&!labelDescription.includes('Price'));
  assert.equal(await review.getByText('Quantity',{exact:true}).count(),0);
  await review.getByLabel('Label 1').fill('Quantity');await review.getByLabel('Label 2').fill('Price');
  await review.getByRole('button',{name:'Check labels and save'}).click();
  await review.getByRole('heading',{name:'Saved result · 100%'}).waitFor();
  await review.getByRole('button',{name:'Continue review'}).click();
  await review.getByRole('heading',{name:'Draw the axes'}).waitFor();
  await review.getByRole('button',{name:'Add axes'}).click();
  await review.getByLabel('Required explanation').fill('Both axes should be labelled.');
  const mark=review.getByRole('button',{name:'Mark and save diagram with AI'});
  await mark.click();
  await review.getByText('A usable AI diagram mark is unavailable. Compare and self-grade instead.',{exact:true}).waitFor();
  assert.equal(writes,2);
  await mark.click();
  await review.getByRole('heading',{name:'Saved result · 60%'}).waitFor();
  assert.equal(writes,3);
  assert.equal(remote.state.flashcardLearning.savedSessions[0].diagramAnswerBoard.shapes.length,2);
  assert.equal(remote.state.flashcardLearning.savedSessions[0].diagramAnswerBoardQuestionId,'q2');
  assert.deepEqual(remote.state.flashcardDecks[0].cards[0].data.board,board);
  assert.equal(remote.state.flashcardLearning.reviewHistory.at(-1).score,0.6);
  assert.deepEqual(remote.state.flashcardDecks[0].aiQuiz.questions[1].lastMissing,['Quantity','Price']);
 }finally{await page.close();}
}

async function checkCourseInsights(browser){
 const page=await openFixture(browser,'./fixtures/study-settings.ts',false);
 try{
  const {findCourseSpec,parserVersion}=await import('../../preview/src/features/classes/course-catalogue.ts');
  const spec=findCourseSpec('Accounting');
  const subjectId='accounting',official='Students should calculate depreciation using the straight-line method.';
  let remote={state:{settings:{},subjects:[{id:subjectId,name:'Accounting'}],flashcardDecks:[{id:'d',subjectId,topic:'Fixed assets',cards:[{id:'c',front:'Calculate depreciation',back:'Cost less residual value divided by useful life'}]}]},user_id:'fixture-account',updated_at:'2025-01-03T00:00:00.123400Z'};
  let cache=null,writes=0,cacheWrites=0,analyses=0,matches=0;
  await page.route('https://drafts.example.test/fixture-state**',route=>{
   if(route.request().method()==='GET')return route.fulfill({json:remote});
   const {name,input}=route.request().postDataJSON();assert.equal(name,'save_study_state');assert.equal(input.p_expected_updated_at,remote.updated_at);
   writes++;remote={...remote,state:input.p_state,updated_at:'2025-01-03T00:00:00.'+String(123400+writes)+'Z'};
   return route.fulfill({json:{data:remote.updated_at,error:null}});
  });
  await page.route('https://drafts.example.test/fixture-course-spec-cache',route=>{
   const body=route.request().postDataJSON();
   if(body.action==='get'){
    assert.equal(body.specId,spec.id);assert.equal(body.sourceSha,spec.sha);
   }else{
    assert.equal(body.action,'save');assert.equal(route.request().headers().authorization,'Bearer fixture-token');assert.equal(body.record.sourceSha,spec.sha);
    cacheWrites++;cache={user_id:'fixture-account',spec_id:spec.id,source_sha:spec.sha,source_path:spec.file,parser_version:parserVersion,page_count:body.record.pageCount,analysed_pages:body.record.analysedPages,outcomes:body.record.outcomes};
   }
   return route.fulfill({json:{record:cache}});
  });
  await page.route('https://drafts.example.test/fixture-ai-chat',route=>{
   const input=JSON.parse(route.request().postDataJSON().contents[0].parts[0].text);
   let response;
   if(input.pages){
    analyses++;assert.deepEqual(input.pages,[{page:1,text:official}]);
    response={outcomes:[{section:'Fixed assets',strand:'',officialText:analyses===1?'Invented statement from nowhere.':official,page:1,kind:'learning_outcome',flashcardSuitability:'flashcard',subObjectives:[{text:'Calculate straight-line depreciation',dimension:'application',flashcardSuitability:'flashcard'}]}]};
   }else{
    matches++;assert.equal(input.cards.length,1);assert.equal(input.cards[0].material,'Cost less residual value divided by useful life');
    response={mappings:[{alias:input.cards[0].alias,objectiveIds:[matches===1?'invented':input.cards[0].candidates[0].id],confidence:0.9}]};
   }
   return route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]}});
  });
  await page.evaluate(async()=>{const container=document.createElement('main');document.body.append(container);await (await import('/fixture.js')).mountCourseInsights(container);});
  await page.getByRole('button',{name:'Course spec',exact:true}).click();
  const tracker=page.getByRole('region',{name:'Course specification tracker'});
  const importButton=tracker.getByRole('button',{name:'Import and analyse specification'});
  await importButton.click();
  await tracker.getByText('A source batch could not be verified. No partial cache was saved.',{exact:true}).waitFor();
  assert.equal(cacheWrites,0);
  await importButton.click();
  const review=tracker.getByRole('region',{name:'Review specification analysis'});
  await review.getByRole('heading',{name:'Review extracted outcomes'}).waitFor();
  assert.equal(cacheWrites,0);
  await review.getByText('Fixed assets · Page 1',{exact:true}).click();
  await review.getByText(official,{exact:true}).waitFor();
  await review.getByRole('button',{name:'Save reviewed analysis'}).click();
  await tracker.getByText('Specification saved.',{exact:true}).waitFor();
  assert.equal(cacheWrites,1);
  assert.equal(cache.page_count,2);assert.equal(cache.analysed_pages,1);
  const check=tracker.getByRole('button',{name:'Check flashcard coverage'});
  await check.click();
  await tracker.getByText('The AI did not return a valid mapping for every card. No mappings were saved.',{exact:true}).waitFor();
  assert.equal(writes,0);
  await check.click();
  await tracker.getByText('Coverage saved.',{exact:true}).waitFor();
  await tracker.getByText('1 of 1 cards checked against this specification. Coverage check complete for the saved cards.',{exact:true}).waitFor();
  assert.equal(writes,1);
  assert.equal(remote.state.flashcardLearning.curriculumCardMap['d:c'].objectiveIds[0],cache.outcomes[0].subObjectives[0].id);
  await tracker.getByText('Fixed assets · 1 covered',{exact:true}).click();
  await tracker.getByText(official,{exact:true}).waitFor();
  await page.evaluate(async()=>{(await import('/fixture.js')).signOutFixture();});
  await page.getByText('Course account unavailable.',{exact:true}).waitFor();
  assert.equal(await tracker.count(),0);
 }finally{await page.close();}
}

async function checkWordbankAI(browser){
 const page=await openFixture(browser,'./fixtures/study-settings.ts',false);
 try{
  let remote={state:{settings:{},subjects:[{id:'s',name:'Spanish',category:'language',taxonomyId:'spanish'}],classTopics:[{id:'t',subjectId:'s',label:'Family',status:'done',rating:'bad'},{id:'u',subjectId:'s',label:'Travel',status:'done',rating:'good'}],wordbankVocab:[{id:'v1',subjectId:'s',phrase:'creo que',english:'I think that'},{id:'v2',subjectId:'s',phrase:'diría que',english:'I would say that'}]},user_id:'fixture-account',updated_at:'2025-01-03T00:00:00.123400Z'};
  let writes=0,lookups=0,photos=0,essays=0;
  await page.route('https://drafts.example.test/fixture-state**',route=>{
   if(route.request().method()==='GET')return route.fulfill({json:remote});
   const {name,input}=route.request().postDataJSON();assert.equal(name,'save_study_state');assert.equal(input.p_expected_updated_at,remote.updated_at);
   writes++;remote={...remote,state:input.p_state,updated_at:'2025-01-03T00:00:00.'+String(123400+writes)+'Z'};
   return route.fulfill({json:{data:remote.updated_at,error:null}});
  });
  await page.route('https://drafts.example.test/fixture-ai-chat',route=>{
   const body=route.request().postDataJSON(),parts=body.contents[0].parts,input=JSON.parse(parts[0].text);
   let response;
   if(input.essay||input.wordbank){
    essays++;assert.ok(input.wordbank.some(row=>row.phrase==='gracias'));assert.equal(input.language,'Spanish');
    response={transcript:essays===1?'Changed essay.':'Yo tieno un perro.',overallComment:'Review the first-person form.',rating:'ok',spelling:[],grammar:[{mistake:'tieno',correction:'tengo',explanation:'First-person irregular form.'}],suggestions:[]};
   }else if(parts.length===2){
    photos++;assert.equal(parts[1].inlineData.mimeType,'image/jpeg');
    response={items:photos===1?[{phrase:'hola',english:''}]:[{phrase:'hola',english:'hello'},{phrase:'adiós',english:'goodbye'}]};
   }else if(input.candidates){
    const candidate=input.candidates.find(c=>c.front==='diría que');assert.ok(candidate);assert.equal('id' in candidate,false);
    response={aliases:[candidate.alias],note:'Similar essay meaning.'};
   }else if(input.front&&input.back){
    response={items:[{front:'opino que',back:'I am of the opinion that'}]};
   }else{
    lookups++;assert.equal(input.front,'gracias');assert.equal(input.back,'');
    response=lookups===1?{front:'changed source',back:'thank you'}:{front:'gracias',back:'thank you'};
   }
   return route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]}});
  });
  await page.evaluate(async()=>{const container=document.createElement('main');document.body.append(container);(await import('/fixture.js')).mountWordbankAI(container);});
  const classes=page.getByRole('region',{name:'Saved classes'});
  await classes.getByRole('button',{name:'Spanish · 0 in progress'}).click();
  await classes.getByRole('tab',{name:'Wordbank'}).click();
  await classes.getByRole('button',{name:'Add phrase',exact:true}).click();
  await classes.getByLabel('Phrase',{exact:true}).fill('gracias');
  const lookup=classes.getByRole('button',{name:'Look up missing translation'});
  await lookup.click();
  await classes.getByText('No valid translation returned. Enter the missing side manually.',{exact:true}).waitFor();
  assert.equal(writes,0);assert.equal(await classes.getByLabel('Phrase',{exact:true}).inputValue(),'gracias');
  await lookup.click();
  await classes.getByText('Translation suggested. Review it before saving.',{exact:true}).waitFor();
  assert.equal(await classes.getByLabel('English meaning',{exact:true}).inputValue(),'thank you');assert.equal(writes,0);
  await classes.getByRole('button',{name:'Save wordbank entry'}).click();
  await classes.getByText('Saved to your account.',{exact:true}).waitFor();
  assert.equal(writes,1);
  await classes.getByRole('searchbox', { name: 'Search wordbank', exact: true }).fill('I think that');
  await classes.getByRole('button',{name:'Search by meaning with AI'}).click();
  await classes.getByText(/Similar essay meaning.*Checked 3 of 3/).waitFor();
  await classes.getByRole('button',{name:'Suggest alternatives to diría que'}).click();
  const suggestions=classes.getByRole('region',{name:'Suggested alternatives'});
  await suggestions.getByText('opino que',{exact:true}).waitFor();
  await suggestions.getByRole('button',{name:'Use as new entry'}).click();
  assert.equal(await classes.getByLabel('Phrase',{exact:true}).inputValue(),'opino que');
  assert.equal(writes,1);
  await classes.getByRole('button',{name:'Cancel',exact:true}).click();
  await classes.getByText('Import vocabulary from a photo',{exact:true}).click();
  const photo=classes.getByRole('region',{name:'Vocabulary photo import'});
  const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=400;canvas.height=180;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,400,180);ctx.fillStyle='black';ctx.font='24px sans-serif';ctx.fillText('hola = hello',20,50);return canvas.toDataURL('image/png').split(',')[1];});
  await photo.getByLabel('Choose vocabulary photo').setInputFiles({name:'notes.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await photo.getByRole('img',{name:'Prepared vocabulary photo'}).waitFor();
  await photo.getByRole('button',{name:'Extract vocabulary pairs'}).click();
  await photo.getByText('No valid vocabulary pairs were returned. No entries were saved.',{exact:true}).waitFor();
  assert.equal(writes,1);
  await photo.getByRole('button',{name:'Extract vocabulary pairs'}).click();
  await photo.getByRole('heading',{name:'Review extracted vocabulary'}).waitFor();
  await photo.getByLabel('English meaning 1').fill('hello / hi');
  await photo.getByRole('checkbox',{name:'Include pair 2'}).uncheck();
  await photo.getByRole('button',{name:'Save selected vocabulary (1)'}).click();
  await photo.getByText('Reviewed vocabulary saved; existing duplicate pairs were skipped.',{exact:true}).waitFor();
  assert.equal(writes,2);
  assert.equal(remote.state.wordbankVocab.length,4);assert.equal(remote.state.wordbankVocab.at(-1).phrase,'hola');assert.equal(remote.state.wordbankVocab.at(-1).english,'hello / hi');assert.equal(remote.state.wordbankVocab.at(-1).source,'photo');
  await classes.getByRole('tab',{name:'Essay marking'}).click();
  const essay=classes.getByRole('region',{name:'Essay marking'});
  await essay.getByLabel('Essay text',{exact:true}).fill('Yo tieno un perro.');
  await essay.getByText('Related topics (optional) · 0 selected',{exact:true}).click();
  await essay.getByRole('checkbox',{name:'Family',exact:true}).check();
  await essay.getByRole('button',{name:'Mark essay',exact:true}).click();
  await essay.getByText('No valid feedback returned. Check the source and try again.',{exact:true}).waitFor();
  assert.equal(writes,2);
  await essay.getByRole('button',{name:'Mark essay',exact:true}).click();
  await essay.getByRole('heading',{name:'Overall feedback · Developing',exact:true}).waitFor();
  assert.equal(writes,2);
  await essay.getByRole('button',{name:'Discard feedback',exact:true}).click();
  assert.equal(writes,2);
  await essay.getByRole('button',{name:'Mark essay',exact:true}).click();
  await essay.getByRole('button',{name:'Save essay feedback and topic ratings',exact:true}).click();
  await essay.getByText('Essay feedback saved to history.',{exact:true}).waitFor();
  assert.equal(writes,3);assert.equal(remote.state.essayMarks.length,1);assert.equal(remote.state.classTopics[0].rating,'ok');assert.equal(remote.state.classTopics[1].rating,'good');
  await essay.getByText('2026-12-09 · Developing · Family',{exact:true}).click();
  await essay.getByText('First-person irregular form.',{exact:true}).waitFor();
  await page.evaluate(async()=>{(await import('/fixture.js')).signOutFixture();});
  await page.getByText('Wordbank account unavailable.',{exact:true}).waitFor();
 }finally{await page.close();}
}

async function checkDirtyRecovery(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    await page.route('https://drafts.example.test/fixture-state**', route => {
      assert.equal(route.request().method(), 'GET');
      return route.fulfill({ json: {
        state: { settings: { theme: 'light' }, notes: ['Account work'] },
        user_id: 'fixture-account', updated_at: '2025-01-03T00:00:00.123401Z'
      } });
    });
    const raw = JSON.stringify({ settings: { theme: 'dark' }, flashcardDecks: [{ id: 'offline-work' }] });
    const archived = JSON.stringify({ settings: { theme: 'light' }, notes: ['Previously saved on this device'] }, null, 2);
    await page.evaluate(async payload => {
      localStorage.setItem('simple-study-v1', payload);
      localStorage.setItem('simple-study-v1:userId', 'fixture-account');
      localStorage.setItem('simple-study-v1:cloudRevision', '2025-01-03T00:00:00.123400Z');
      localStorage.setItem('simple-study-v1:dirty', '1');
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountStudyRecovery(container);
    }, raw);
    const compare = page.getByRole('button', { name: 'Compare saved copies' });
    await compare.click();
    await page.getByRole('status').filter({ hasText: /different revisions/ }).waitFor();
    await page.getByText('flashcard Decks — Device only').waitFor();
    await page.getByText('notes — Account only').waitFor();

    const newer = JSON.stringify({ ...JSON.parse(raw), offlineNote: 'New edit' });
    await page.evaluate(payload => localStorage.setItem('simple-study-v1', payload), newer);
    await page.getByRole('button', { name: 'Download device copy' }).click();
    await page.getByRole('status').filter({ hasText: /device copy changed/ }).waitFor();
    await compare.click();
    const downloadEvent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download device copy' }).click();
    const download = await downloadEvent;
    assert.equal(download.suggestedFilename(), 'studylc-device-recovery.json');
    assert.equal(await readFile(await download.path(), 'utf8'), newer);
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1:dirty')), '1');
    await page.evaluate(payload => {
      localStorage.setItem('simple-study-v1:recovery:fixture-account', payload);
      localStorage.setItem('simple-study-v1:recovery:someone-else', '{"settings":{},"notes":["Other account"]}');
    }, archived);
    await page.getByRole('button', { name: 'Find saved device backup' }).click();
    const archivedEvent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download saved device backup' }).click();
    assert.equal(await readFile(await (await archivedEvent).path(), 'utf8'), archived);

    await page.evaluate(async () => {
      localStorage.removeItem('simple-study-v1:dirty');
      localStorage.setItem('simple-study-v1:cloudRevision', '2025-01-03T00:00:00.123401Z');
      (await import('/fixture.js')).refresh();
    });
    await compare.click();
    await page.getByRole('status').filter({ hasText: /shows the current account revision/ }).waitFor();
    const unmarkedEvent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download device copy' }).click();
    assert.equal(await readFile(await (await unmarkedEvent).path(), 'utf8'), newer);

    await page.evaluate(async () => (await import('/fixture.js')).signOutFixture());
    await page.getByRole('heading', { name: 'Unsynced study work' }).waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('heading', { name: 'Saved device backup' }).count(), 0);
  } finally {
    await page.close();
  }
}

async function checkAccountDraftRecovery(browser) {
  const page=await openFixture(browser,'./fixtures/study-settings.ts',false);
  try{
    const revision='2025-01-03T00:00:00.123400Z';
    const next='2025-01-03T00:00:00.123401Z';
    const current={settings:{},subjects:[{id:'maths',name:'Maths'}],flashcardDecks:[],keep:{unknown:true}};
    const original={_backupId:'recover-a',_backupUserId:'fixture-account',_backupSavedAt:1,subjectId:'maths',mode:'manual',topic:'Recovered draft',cards:[{id:'old',front:'Original prompt',back:'Original answer',custom:true}]};
    const third='2025-01-03T00:00:00.123402Z';
    let saved=null,writes=0;
    await page.route('https://drafts.example.test/fixture-state**',route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{user_id:'fixture-account',updated_at:revision,state:current}});
      const {name,input}=route.request().postDataJSON();
      assert.equal(name,'save_study_state');
      assert.equal(input.p_user_id,'fixture-account');
      assert.equal(input.p_expected_updated_at,writes===0?revision:next);
      writes++;saved=input.p_state;
      return route.fulfill({json:{data:writes===1?next:third,error:null}});
    });
    await page.evaluate(async(original)=>{
      localStorage.setItem('fc-draft-backup:recover-a',JSON.stringify(original));
      localStorage.setItem('fc-draft-backup:recover-b',JSON.stringify({...original,_backupId:'recover-b',_backupUserId:'different-account',topic:'Foreign draft'}));
      localStorage.setItem('fc-draft-backup:recover-graph',JSON.stringify({...original,_backupId:'recover-graph',topic:'Recovered diagram',cards:[{id:'old-graph',type:'graph',front:'Supply curve',back:'Notes',board:{shapes:[{id:'old-line',t:'line',x1:10,y1:30,x2:100,y2:90,color:'#000000'}]}}]}));
      const container=document.createElement('main');document.body.append(container);
      await (await import('/fixture.js')).mountAccountDraftRecovery(container);
    },original);
    await page.getByText('Recover unsaved flashcard drafts',{exact:true}).click();
    await page.getByLabel('Draft subject').selectOption('maths');
    await page.getByRole('button',{name:'Find my drafts'}).click();
    await page.getByRole('button',{name:'Restore Recovered draft'}).click();
    assert.equal(await page.getByRole('button',{name:'Restore Foreign draft'}).count(),0);
    await page.getByLabel('Card 1 front',{exact:true}).fill('Recovered edited prompt');
    assert.equal(writes,0);
    await page.getByRole('button',{name:'Save as private deck'}).click();
    await page.getByText('Recovered text saved as a new private deck. The original backup is unchanged.',{exact:true}).waitFor();
    assert.equal(writes,1);
    assert.deepEqual(saved.keep,current.keep);
    assert.equal(saved.flashcardDecks.length,1);
    assert.equal(saved.flashcardDecks[0].isPrivate,true);
    assert.equal(saved.flashcardDecks[0].cards[0].front,'Recovered edited prompt');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fc-draft-backup:recover-a'))),original);
    await page.getByRole('button',{name:'Back to backups'}).click();
    await page.getByRole('button',{name:'Restore Recovered diagram'}).click();
    await page.getByRole('button',{name:'View diagram'}).click();
    await page.locator('canvas').waitFor();
    assert.equal(writes,1);
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:'Copy supported saved cards'}).click();
    await page.getByText('Recovered cards saved as a new private deck. The original backup is unchanged.',{exact:true}).waitFor();
    assert.equal(writes,2);
    assert.equal(saved.flashcardDecks.length,2);
    assert.equal(saved.flashcardDecks[1].cards[0].data.board.shapes[0].t,'line');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('fc-draft-backup:recover-graph')).cards[0].board.shapes[0].id),'old-line');
    await page.evaluate(async()=> (await import('/fixture.js')).signOutFixture());
    await page.getByRole('button',{name:'Copy supported saved cards'}).waitFor({state:'detached'});
    await page.getByRole('button',{name:'Save as private deck'}).waitFor({state:'detached'});
    assert.equal(await page.getByRole('button',{name:'Save as private deck'}).count(),0);
  }finally{await page.close();}
}

async function checkPaperAccount(browser){
  const page=await openFixture(browser,'./fixtures/paper-account.tsx',false);
  try{
    await page.evaluate(async()=>{const node=document.createElement('main');document.body.append(node);(await import('/fixture.js')).mount(node);});
    await page.getByRole('button',{name:'Open or check saved account answers'}).click();
    await page.getByText('Saved account answers opened.',{exact:true}).waitFor();
    assert.equal(await page.getByLabel('Answer box 1',{exact:true}).inputValue(),'Original answer');
    await page.getByLabel('Answer box 1',{exact:true}).fill('Updated answer');
    await page.getByRole('button',{name:'Save answers to account'}).click();
    await page.getByText('Answers saved to your account.',{exact:true}).waitFor();
    const read=()=>page.evaluate(async()=>(await import('/fixture.js')).inspect());
    const saved=await read();
    assert.equal(saved.writes,1);
    assert.equal(saved.row.answers.boxes[0].value,'Updated answer');
    assert.equal(saved.row.answers.boxes[0].extra,true);
    assert.equal(saved.row.answers.detV,3);
    await page.getByLabel('Answer box 1',{exact:true}).fill('Unsaved competing answer');
    await page.evaluate(async()=>(await import('/fixture.js')).compete());
    await page.getByRole('button',{name:'Save answers to account'}).click();
    await page.getByText(/Another device changed these answers/).waitFor();
    assert.equal(await page.getByLabel('Answer box 1',{exact:true}).inputValue(),'Unsaved competing answer');
    assert.equal((await read()).row.answers.boxes[0].value,'Other device answer');
    assert.equal((await read()).writes,1);
    assert.equal(await page.getByRole('button',{name:'Save answers to account'}).isDisabled(),true);
  }finally{await page.close();}
}

async function checkAuthForms(browser){
  const page=await openFixture(browser,'./fixtures/staging-auth-forms.tsx',false);
  try{
    await page.evaluate(async()=>{
      const container=document.createElement('main');document.body.append(container);
      (await import('/fixture.js')).mountAuth(container);
    });
    const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
    await page.getByLabel('Staging email').fill('fixture@example.test');
    await page.getByRole('button',{name:'Sign up',exact:true}).click();
    await page.getByLabel('Staging password').fill('fixturepassword');
    await page.getByLabel('Confirm password',{exact:true}).fill('notmatching');
    await page.getByRole('button',{name:'Create staging account'}).click();
    await page.getByText('Use matching passwords of at least eight characters.',{exact:true}).waitFor();
    assert.equal((await read()).length,0);
    await page.getByLabel('Confirm password',{exact:true}).fill('fixturepassword');
    await page.getByRole('button',{name:'Create staging account'}).click();
    await page.getByText('Check your email for a confirmation link.',{exact:true}).waitFor();
    assert.deepEqual((await read())[0],{kind:'signup',input:{email:'fixture@example.test',options:{emailRedirectTo:'https://drafts.example.test/account-preview?auth=signup'}}});
    await page.getByRole('button',{name:'Back to sign in'}).click();
    await page.getByRole('button',{name:'Forgot password?'}).click();
    await page.getByRole('button',{name:'Send reset link'}).click();
    await page.getByText(/If the account exists, check your email/).waitFor();
    assert.deepEqual((await read())[1],{kind:'recover',input:{email:'fixture@example.test',options:{redirectTo:'https://drafts.example.test/account-preview?auth=recovery'}}});
    await page.getByRole('button',{name:'Back to sign in'}).click();
    await page.getByRole('button',{name:'Resend confirmation email'}).click();
    await page.getByRole('button',{name:'Resend confirmation',exact:true}).click();
    await page.getByText('If confirmation is needed, check your email.',{exact:true}).waitFor();
    assert.equal((await read())[2].kind,'resend');
    await page.getByRole('button',{name:'Back to sign in'}).click();
    await page.getByRole('button',{name:'Continue with Google'}).click();
    await page.waitForFunction(async()=> (await (await import('/fixture.js')).read()).length===4);
    assert.deepEqual((await read())[3],{kind:'oauth',input:{provider:'google',options:{redirectTo:'https://drafts.example.test/account-preview?auth=oauth'}}});
    await page.evaluate(async()=>{
      const container=document.createElement('section');document.body.append(container);
      (await import('/fixture.js')).mountRecovery(container);
    });
    await page.getByLabel('New password',{exact:true}).fill('fixturepassword');
    await page.getByLabel('Confirm new password',{exact:true}).fill('fixturepassword');
    await page.getByRole('button',{name:'Update password'}).click();
    await page.getByText('Recovery update confirmed.',{exact:true}).waitFor();
    assert.deepEqual((await read())[4],{kind:'update',input:{length:15}});
  }finally{await page.close();}
}

async function checkAccountSetup(browser) {
  const page=await openFixture(browser,'./fixtures/study-settings.ts',false);
  try{
    const revision='2025-01-03T00:00:00.123400Z';
    const current={settings:{theme:'dark'},subjects:[],flashcardDecks:[],keep:{unknown:true}};
    let saved=null,writes=0;
    await page.route('https://drafts.example.test/fixture-state**',route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{user_id:'fixture-account',updated_at:revision,state:current}});
      const {name,input}=route.request().postDataJSON();
      assert.equal(name,'save_study_state');
      assert.equal(input.p_user_id,'fixture-account');
      assert.equal(input.p_expected_updated_at,revision);
      writes++;saved=input.p_state;
      return route.fulfill({json:{data:'2025-01-03T00:00:00.123401Z',error:null}});
    });
    await page.evaluate(async()=>{
      const container=document.createElement('main');document.body.append(container);
      await (await import('/fixture.js')).mountAccountSetup(container);
    });
    await page.getByLabel('Subject names').fill('Maths\nEnglish\nPhysics');
    assert.equal(writes,0);
    await page.getByRole('button',{name:'Save study subjects'}).click();
    await page.locator('main[data-saved="yes"]').waitFor();
    assert.equal(writes,1);
    assert.deepEqual(saved.subjects.map(s=>s.name),['Maths','English','Physics']);
    assert.equal(saved.settings.onboarded,true);
    assert.equal(saved.settings.theme,'dark');
    assert.deepEqual(saved.keep,current.keep);
  }finally{await page.close();}
}

async function checkAccountHistory(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    const recovered = { id: 'legacy-archive-deck', topic: 'Older flashcards', subjectId: 'maths',
      cards: [{ id: 'archived-card', front: 'One plus one', back: 'Two' }] };
    const snapshot = { settings: {}, flashcardDecks: [recovered] };
    const metadata = { id: 8, user_id: 'fixture-account', snapshotted_at: '2025-01-03T03:00:00Z' };
    const revision = '2025-01-03T04:00:00Z';
    const current = { settings: { theme: 'dark' }, subjects: [{ id: 'maths' }], flashcardDecks: [] };
    let fetchedBackups = 0;
    let restored = null;
    await page.route('https://drafts.example.test/fixture-state**', route => {
      if (route.request().method() === 'GET') return route.fulfill({
        json: { user_id: 'fixture-account', updated_at: revision, state: current }
      });
      const { name, input } = route.request().postDataJSON();
      assert.equal(name, 'save_study_state');
      assert.equal(input.p_user_id, 'fixture-account');
      assert.equal(input.p_expected_updated_at, revision);
      restored = input.p_state;
      return route.fulfill({ json: { data: '2025-01-03T04:01:00Z', error: null } });
    });
    await page.route('https://drafts.example.test/fixture-history**', route => {
      const request = route.request();
      const parameters = new URL(request.url()).searchParams;
      assert.equal(request.method(), 'GET');
      assert.equal(parameters.get('user_id'), 'eq.fixture-account');
      if (parameters.has('id')) {
        assert.equal(parameters.get('id'), 'eq.8');
        assert.equal(parameters.get('select'), 'id, user_id, snapshotted_at, state');
        fetchedBackups++;
        return route.fulfill({ json: { ...metadata, state: snapshot } });
      }
      assert.equal(parameters.get('select'), 'id, user_id, snapshotted_at');
      assert.equal(parameters.get('limit'), '11');
      return route.fulfill({ json: [metadata] });
    });
    await page.evaluate(async () => {
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountAccountHistory(container);
    });
    await page.getByRole('button', { name: 'Find older account copies' }).click();
    const backup = page.getByRole('button', { name: /View backup from/ });
    await backup.waitFor();
    assert.equal(fetchedBackups, 0);
    await backup.click();
    await page.getByText('Flashcard decks in this copy: 1').waitFor();
    const event = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download account backup' }).click();
    const download = await event;
    assert.deepEqual(JSON.parse(await readFile(await download.path(), 'utf8')), snapshot);
    assert.equal(fetchedBackups, 1);
    await page.getByRole('button', { name: 'Find decks to recover' }).click();
    const confirm = page.getByRole('button', { name: 'Recover selected decks' });
    assert.equal(await confirm.isDisabled(), true);
    await page.getByRole('checkbox', { name: 'Older flashcards' }).check();
    assert.equal(restored, null);
    await confirm.click();
    await page.getByRole('status').filter({ hasText: 'Selected decks were recovered as private copies.' }).waitFor();
    assert.deepEqual(restored, { ...current, flashcardDecks: [{ ...recovered, isPrivate: true }] });
    assert.equal(await page.evaluate(() => localStorage.getItem('simple-study-v1')), null);
    await page.evaluate(async () => (await import('/fixture.js')).signOutFixture());
    await page.getByRole('heading', { name: 'Older account backups' }).waitFor({ state: 'detached' });
  } finally {
    await page.close();
  }
}

async function checkSharedCopies(browser) {
  const page = await openFixture(browser, './fixtures/study-settings.ts', false);
  try {
    const savedCards = [{ front: 'What is two plus two?', back: 'Four' }, { front: 'Next', back: 'New' }];
    const first = { id: '00000000-0000-0000-0000-000000000001', owner_id: 'fixture-account', subject_name: 'Maths',
      deck_id: 'maths-deck', topic: 'My Community deck', updated_at: '2025-01-03T03:00:00Z' };
    let state = {
      settings: {}, subjects: [{ id: 'maths', name: 'Maths' }],
      flashcardDecks: [{ id: 'maths-deck', subjectId: 'maths', topic: first.topic, isPrivate:true,
        cards: [{ id: 'card-a', front: 'What is two plus two?', back: 'four' }] }]
    };
    let writes=0,revision=first.updated_at;
    await page.route('https://drafts.example.test/fixture-state**', route =>{
      if(route.request().method()==='GET')return route.fulfill({json:{user_id:'fixture-account',updated_at:revision,state}});
      const {name,input}=route.request().postDataJSON();
      assert.equal(name,'save_study_state');
      assert.equal(input.p_user_id,'fixture-account');
      assert.equal(input.p_expected_updated_at,revision);
      writes++;
      state=input.p_state;
      revision=new Date(Date.parse(revision)+1000).toISOString();
      return route.fulfill({json:{data:revision,error:null}});
    });
    await page.route('https://drafts.example.test/fixture-community_decks**', route => {
      const request = route.request();
      const parameters = new URL(request.url()).searchParams;
      assert.equal(request.method(), 'GET');
      assert.equal(parameters.get('owner_id'), 'eq.fixture-account');
      const payload = parameters.has('id');
      assert.equal(parameters.get('select').includes('snapshot'), payload);
      return route.fulfill({ json: payload ? { ...first, snapshot: { cards: savedCards } } : [first] });
    });
    let legacyCalls = 0;
    await page.route('https://drafts.example.test/fixture-shared_flashcard_sets**', route => {
      const request = route.request();
      const parameters = new URL(request.url()).searchParams;
      assert.equal(request.method(), 'GET');
      assert.equal(parameters.get('owner_id'), 'eq.fixture-account');
      assert.equal(parameters.get('select').includes('share_code'), false);
      if (++legacyCalls === 1) return route.fulfill({ status: 503 });
      return route.fulfill({ json: [{ ...first, topic: 'Earlier shared set', created_at: first.updated_at }] });
    });
    await page.evaluate(async () => {
      const container = document.createElement('main');
      document.body.append(container);
      (await import('/fixture.js')).mountSharedCopies(container);
    });
    const legacy = page.getByRole('button', { name: 'Find older shared sets' });
    await legacy.click();
    await page.getByText('This source could not be checked.').waitFor();
    await page.getByRole('button', { name: 'Find community copies' }).click();
    await page.getByRole('button', { name: 'View My Community deck (Maths)' }).click();
    await page.getByText('Matching cards: 1').waitFor();
    await page.getByText('Cards only in this backup: 1').waitFor();
    const event = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download shared copy' }).click();
    assert.deepEqual(JSON.parse(await readFile(await (await event).path(), 'utf8')).snapshot.cards, savedCards);
    const existingCard=structuredClone(state.flashcardDecks[0].cards[0]);
    await page.getByText('Review 1 missing cards',{exact:true}).click();
    await page.getByText('Next',{exact:true}).waitFor();
    assert.equal(writes,0);
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:'Restore missing cards',exact:true}).click();
    await page.getByText('Recovery saved. Original shared copies are unchanged.',{exact:true}).waitFor();
    assert.equal(writes,1);
    assert.equal(state.flashcardDecks.length,1);
    assert.deepEqual(state.flashcardDecks[0].cards[0],existingCard);
    assert.equal(state.flashcardDecks[0].cards[1].front,'Next');
    await page.getByRole('button',{name:'Find community copies'}).click();
    await page.getByRole('button',{name:'View My Community deck (Maths)'}).click();
    await page.getByText('Matching cards: 2',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Restore missing cards',exact:true}).count(),0);
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:'Restore private copy',exact:true}).click();
    await page.getByText('Recovery saved. Original shared copies are unchanged.',{exact:true}).waitFor();
    assert.equal(writes,2);
    assert.equal(state.flashcardDecks.length,2);
    assert.equal(state.flashcardDecks[1].isPrivate,true);
    assert.equal(state.flashcardDecks[1].cards.length,2);
    await legacy.click();
    await page.getByRole('button', { name: 'View Earlier shared set (Maths)' }).waitFor();
    await page.evaluate(async () => (await import('/fixture.js')).signOutFixture());
    await page.getByRole('heading', { name: 'Recover from shared copies' }).waitFor({ state: 'detached' });
  } finally {
    await page.close();
  }
}

async function checkMathsHelper(browser) {
  const page=await openFixture(browser,'./fixtures/maths-helper.tsx',true);
  try {
    const tutor=page.getByRole('region',{name:'Maths Helper workspace'});
    const calls=[],parts=[];
    let releaseSlow;
    const slow=new Promise(resolve=>{releaseSlow=resolve;});
    const answer={summary:'Subtract two.',steps:[{title:'Isolate x',math:'x=3',explanation:'Subtract 2.',why:'Equality is preserved.',rule:'Subtraction',check:'3+2=5'}],finalAnswer:'x=3',note:''};
    await page.route('https://drafts.example.test/fixture-ai-chat',async route=>{
      const body=route.request().postDataJSON();
      const input=JSON.parse(body.contents[0].parts[0].text);
      calls.push(input);parts.push(body.contents[0].parts);
      if(input.question==='Wait for sign out')await slow;
      const response=input.question==='Invalid answer'?{wrong:'format'}:answer;
      await route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]}});
    });
    const composer=tutor.getByLabel('Maths question');
    await composer.fill('Find x if x+2=5');
    await tutor.getByRole('button',{name:'Send question'}).click();
    await tutor.getByText('Why: Equality is preserved.',{exact:true}).waitFor();
    assert.equal(calls.length,1);
    assert.deepEqual(calls[0].recent,[]);
    await tutor.getByRole('button',{name:'Ask about step 1'}).click();
    assert.match(await composer.inputValue(),/Explain step 1 in more detail/);
    assert.match(await composer.inputValue(),/Working: x=3/);
    await tutor.getByRole('slider',{name:'Explanation level'}).fill('0');
    await composer.fill('Check again');
    await tutor.getByRole('button',{name:'Send question'}).click();
    const solved=tutor.getByRole('article').last();
    await solved.getByRole('heading',{name:'Maths Helper · Solve'}).waitFor();
    assert.equal(await solved.locator('ol').count(),0);
    assert.equal(await solved.getByText('Final answer',{exact:true}).count(),1);
    assert.equal(calls[1].recent[0].question,'Find x if x+2=5');
    const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=200;canvas.height=120;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,200,120);ctx.fillStyle='black';ctx.font='20px sans-serif';ctx.fillText('x + 2 = 5',10,40);return canvas.toDataURL('image/png').split(',')[1];});
    await tutor.getByLabel('Attach a question photo (optional)').setInputFiles({name:'question.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    const prepared=tutor.getByRole('img',{name:'Prepared question photo'});
    await prepared.or(tutor.getByRole('alert')).waitFor();
    assert.equal(await prepared.isVisible(),true,await tutor.getByRole('alert').allTextContents().then(x=>x.join(' ')));
    assert.equal(await parts.length,2);
    await tutor.getByRole('button',{name:'Send question'}).click();
    await tutor.getByRole('img',{name:'Submitted question photo'}).waitFor();
    assert.equal(parts[2][1].inlineData.mimeType,'image/jpeg');
    assert.match(parts[2][1].inlineData.data,/^\/9j\//);
    assert.ok(parts[2][1].inlineData.data.length<=150000);
    assert.equal(calls[2].question,'Please solve the attached mathematics question.');
    await composer.fill('Invalid answer');
    await tutor.getByRole('button',{name:'Send question'}).click();
    await tutor.getByRole('alert').getByText('The AI did not return valid structured mathematics. Try asking again.').waitFor();
    assert.equal(await composer.inputValue(),'Invalid answer');
    assert.equal(parts[3].length,1);
    assert.equal(JSON.stringify(calls[3]).includes(parts[2][1].inlineData.data),false);
    await composer.fill('Wait for sign out');
    await tutor.getByRole('button',{name:'Send question'}).click();
    await tutor.getByRole('button',{name:'Cancel request'}).waitFor();
    await page.evaluate(async()=>{(await import('/fixture.js')).signOut();});
    releaseSlow();
    await tutor.getByText(/AI requests require a verified study account/).waitFor();
    assert.equal(await tutor.getByRole('article').count(),0);
    assert.equal(await tutor.getByRole('button',{name:'Send question'}).isDisabled(),true);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
  } finally {await page.close();}
}

async function checkSparky(browser) {
  const page=await openFixture(browser,'./fixtures/sparky.tsx',true);
  try {
    const sparky=page.getByRole('region',{name:'Sparky assistant'});
    const input=sparky.getByLabel('Ask Sparky');
    const share=sparky.getByRole('checkbox',{name:'Include a limited summary of my study data'});
    const proposed=sparky.getByRole('region',{name:'Proposed task'});
    const confirm=proposed.getByRole('button',{name:'Confirm task creation'});
    const calls=[];
    const task={kind:'create-task',title:'Practise algebra',category:'homework',subject:'Maths',due:'2026-12-10',minutes:30,notes:'Questions 1–5',online:false};
    await page.route('https://drafts.example.test/fixture-ai-chat',async route=>{
      const payload=JSON.parse(route.request().postDataJSON().contents[0].parts[0].text);
      calls.push(payload);
      if(payload.question.startsWith('Tool ')){
        const tool=payload.question.startsWith('Tool vocabulary')?{name:'add_vocabulary',args:{subject:'s1',phrase:'hola',english:'hello'}}:payload.question.startsWith('Tool delete')?{name:'delete_task',args:{task:'t1'}}:{name:'create_event',args:{title:'Maths revision',type:'study',date:'',days:[0,2],start:'17:00',end:'18:00',subject:'s1',location:'',notes:'',inSchool:false,supervised:false}};
        return route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify({reply:'Reply to '+payload.question,proposal:null,tool})}]}}]}});
      }
      const proposal=payload.question.startsWith('Create')?task:payload.question.startsWith('Complete')?{kind:'complete-task',title:task.title,subject:task.subject,due:task.due}:payload.question.startsWith('Reschedule')?{kind:'reschedule-task',title:task.title,subject:task.subject,due:task.due,newDue:'2026-12-18'}:null;
      await route.fulfill({json:{candidates:[{content:{parts:[{text:JSON.stringify({reply:'Reply to '+payload.question,proposal})}]}}]}});
    });
    const read=()=>page.evaluate(async()=>(await import('/fixture.js')).result());
    const send=async(question)=>{
      await input.fill(question);
      await sparky.getByRole('button',{name:'Send',exact:true}).click();
      await sparky.getByText('Reply to '+question,{exact:true}).waitFor();
    };
    assert.equal(await share.isChecked(),false);
    await send('Explain revision');
    assert.equal('studyContext' in calls[0],false);
    await share.check();
    await send('Create first task');
    await proposed.getByText('Practise algebra',{exact:true}).waitFor();
    assert.deepEqual(calls[1].studyContext.subjects,['Maths']);
    assert.equal(JSON.stringify(calls[1]).includes('subject-private'),false);
    assert.equal((await read()).writes,0);
    await proposed.getByRole('button',{name:'Discard proposal'}).click();
    assert.equal(await proposed.count(),0);
    assert.equal((await read()).writes,0);
    await send('Create stale task');
    await page.evaluate(async()=>(await import('/fixture.js')).revise());
    await proposed.getByText(/source revision changed/).waitFor();
    assert.equal(await confirm.isDisabled(),true);
    assert.equal((await read()).writes,0);
    await send('Create fresh task');
    await confirm.click();
    await sparky.getByText('Task saved to your study account. Open Tasks to review it.').waitFor();
    const saved=await read();
    assert.equal(saved.writes,1);
    assert.equal(saved.snapshot.tasks.length,1);
    assert.equal(saved.snapshot.tasks[0].subjectId,'subject-private');
    assert.equal(saved.snapshot.tasks[0].title,'Practise algebra');
    await share.uncheck();
    await send('General study advice');
    assert.equal('studyContext' in calls[4],false);
    assert.deepEqual(calls[4].recent.map(row=>row.question),['Explain revision']);
    await send('Complete without context');
    assert.equal(await proposed.count(),0);
    assert.equal((await read()).writes,1);
    await share.check();
    await send('Complete and discard');
    const completion=proposed.getByRole('button',{name:'Confirm task completion'});
    await completion.waitFor();
    assert.equal((await read()).writes,1);
    await proposed.getByRole('button',{name:'Discard proposal'}).click();
    await send('Complete stale task');
    await page.evaluate(async()=>(await import('/fixture.js')).revise());
    await proposed.getByText(/source revision changed/).waitFor();
    assert.equal(await completion.isDisabled(),true);
    assert.equal((await read()).writes,1);
    await send('Complete fresh task');
    await completion.click();
    await sparky.getByText('Task marked complete in your study account. Open Tasks to review it.').waitFor();
    const completed=await read();
    assert.equal(completed.writes,2);
    assert.deepEqual(completed.snapshot.tasks,[{...saved.snapshot.tasks[0],done:true}]);
    await send('Complete already finished task');
    await sparky.getByText(/Completion requires an exact unfinished homework or project/).waitFor();
    assert.equal(await proposed.count(),0);
    assert.equal((await read()).writes,2);
    await send('Create task to reschedule');
    await confirm.click();
    await sparky.getByText('Task saved to your study account. Open Tasks to review it.').waitFor();
    const beforeReschedule=await read();
    assert.equal(beforeReschedule.writes,3);
    await send('Reschedule task');
    await proposed.getByText('2026-12-18',{exact:true}).waitFor();
    assert.equal((await read()).writes,3);
    await proposed.getByRole('button',{name:'Confirm deadline change'}).click();
    await sparky.getByText('Task deadline updated in your study account. Open Tasks to review it.').waitFor();
    const rescheduled=await read();
    assert.equal(rescheduled.writes,4);
    assert.deepEqual(rescheduled.snapshot.tasks,[beforeReschedule.snapshot.tasks[0],{...beforeReschedule.snapshot.tasks[1],due:'2026-12-18'}]);
    const action=sparky.getByRole('region',{name:'Proposed assistant action'});
    const approve=action.getByRole('button',{name:'Confirm action'});
    await send('Tool delete stale');
    await action.getByText(/Delete task: Practise algebra/).waitFor();
    await page.evaluate(async()=>(await import('/fixture.js')).revise());
    await approve.and(page.locator(':disabled')).waitFor();
    assert.equal((await read()).writes,4);
    await action.getByRole('button',{name:'Discard proposal'}).click();
    await send('Tool event');
    await action.getByText('Mon, Wed',{exact:true}).waitFor();
    assert.equal((await read()).writes,4);
    await action.getByRole('button',{name:'Discard proposal'}).click();
    assert.equal(await action.count(),0);
    await send('Tool vocabulary for maths');
    await sparky.getByText('Choose an available language subject. No changes were made.').waitFor();
    assert.equal(await action.count(),0);
    await send('Tool delete fresh');
    await approve.click();
    await sparky.getByText('Confirmed and saved to your study account.').waitFor();
    const afterDelete=await read();
    assert.equal(afterDelete.writes,5);
    assert.deepEqual(afterDelete.snapshot.tasks,[rescheduled.snapshot.tasks[1]]);
    await share.uncheck();
    await send('Tool delete without sharing');
    await sparky.getByText('This action needs current shared study context. Enable it and ask again.').waitFor();
    assert.equal(await action.count(),0);
    assert.equal((await read()).writes,5);
    await page.evaluate(async()=>(await import('/fixture.js')).signOut());
    await sparky.getByText(/AI requests require a verified study account/).waitFor();
    assert.equal(await sparky.getByRole('article').count(),0);
    assert.equal(await sparky.getByRole('button',{name:'Send',exact:true}).isDisabled(),true);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
  } finally {await page.close();}
}

async function checkNotebook(browser){
  const page=await openFixture(browser,'./fixtures/notebook.tsx',true);
  try{
    const open=(name)=>page.locator('.notes-list-card').getByText(name,{exact:true}).click();
    await open('Algebra');
    const workspace=page.getByRole('region',{name:'Notebook workspace'});
    const editor=workspace.getByRole('textbox',{name:'Document page',exact:true});
    await editor.locator('b').getByText('formula',{exact:true}).waitFor();
    await editor.fill('New revision text');
    await editor.evaluate(element=>window.getSelection().selectAllChildren(element));
    const bold=workspace.getByRole('toolbar',{name:'Document formatting'}).getByRole('button',{name:'Bold',exact:true});
    if(await editor.locator('b,strong').count()){
      await bold.click();
      await editor.evaluate(element=>window.getSelection().selectAllChildren(element));
    }
    await bold.click();
    assert.match(await editor.innerHTML(),/<(?:b|strong)>New revision text<\/(?:b|strong)>/);
    const current=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
    await workspace.getByRole('button',{name:'Ruled',exact:true}).click();
    await workspace.getByRole('button',{name:'Red margin',exact:true}).click();
    await workspace.getByRole('textbox',{name:'Margin content',exact:true}).fill('Updated margin');
    await workspace.getByRole('button',{name:'Done',exact:true}).click();
    await workspace.waitFor({state:'detached'});
    const margin=await current();
    assert.equal(margin.subjectNotes[0].pageStyle,'lined');
    assert.equal(margin.subjectNotes[0].marginEnabled,true);
    assert.match(margin.subjectNotes[0].marginHtml,/Updated margin/);
    assert.match(margin.subjectNotes[0].html,/<(?:b|strong)>New revision text<\/(?:b|strong)>/);
    assert.equal(margin.subjectNotes[0].custom,'preserve');
    await open('Original asset');
    assert.equal(await editor.getAttribute('contenteditable'),'false');
    assert.equal(await page.locator('img[src*="invalid.example.test"]').count(),0);
    assert.equal((await current()).subjectNotes[1].html,'<img src="https://invalid.example.test/private.png">');
    await workspace.getByRole('button',{name:'Done',exact:true}).click();
    await page.getByRole('button',{name:/Maths page/,exact:false}).first().click();
    await page.evaluate(async()=>{window.readNotebookFixture=(await import('/fixture.js')).read;});
    await workspace.getByRole('textbox',{name:'Note title',exact:true}).fill('Quadratic graph');
    await page.waitForFunction(()=>window.readNotebookFixture().subjectNotes.at(-1).title==='Quadratic graph');
    await workspace.getByTitle('Add x and y axes',{exact:true}).click();
    await page.waitForFunction(()=>window.readNotebookFixture().subjectNotes.at(-1).board.shapes.length===2);
    await workspace.getByRole('button',{name:'Text box (T)',exact:true}).click();
    const canvas=workspace.locator('.notebook-board-frame canvas').first();
    const bounds=await canvas.boundingBox();
    assert.ok(bounds);
    await page.mouse.click(bounds.x+bounds.width*.25,bounds.y+bounds.height*.25);
    const label=workspace.getByRole('textbox',{name:'Shape text',exact:true});
    await label.fill('x-axis');
    await label.press('Enter');
    await workspace.getByRole('button',{name:'Done',exact:true}).click();
    await workspace.waitFor({state:'detached'});
    const saved=(await current()).subjectNotes.at(-1);
    assert.equal(saved.type,'maths');
    assert.equal(saved.title,'Quadratic graph');
    assert.equal(saved.board.shapes.length,3);
    assert.equal(saved.board.shapes[2].text,'x-axis');
    assert.equal(saved.board.canvasWidth,2200);
    assert.equal(saved.board.canvasHeight,1600);
  }finally{await page.close();}
}

async function checkScopedRecordDeletion(browser){
  const page=await openFixture(browser,'./fixtures/record-deletions.tsx',true);
  try{
    const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
    const initial=await read();
    const classes=page.getByRole('region',{name:'Saved classes'});
    const cao=page.getByRole('region',{name:'Saved CAO planner'});
    async function confirm(button,accept){page.once('dialog',dialog=>accept?dialog.accept():dialog.dismiss());await button.click();}
    await classes.getByRole('button',{name:'Spanish · 2 in progress'}).click();
    await confirm(classes.getByRole('button',{name:'Delete topic Grammar'}),false);
    assert.deepEqual(await read(),initial);
    await confirm(classes.getByRole('button',{name:'Delete topic Grammar'}),true);
    await classes.getByRole('button',{name:'Delete topic Grammar'}).waitFor({state:'detached'});
    assert.deepEqual((await read()).classTopics,[initial.classTopics[1]]);
    assert.deepEqual((await read()).studyPlans['2026-12-08'].blocks[0].items,[{id:'logged',logged:true}]);
    const beforeRating=await read();
    await classes.getByText('Topic details and difficulty',{exact:true}).click();
    await classes.getByRole('group',{name:'Difficulty of Writing'}).getByRole('button',{name:'Challenging',exact:true}).click();
    await classes.getByText('2026-12-08 · challenging',{exact:true}).waitFor();
    assert.deepEqual((await read()).classTopics,[{...beforeRating.classTopics[0],difficultyRatings:[{date:'2026-12-08',rating:'challenging'}]}]);
    assert.deepEqual((await read()).studyPlans,beforeRating.studyPlans);
    await classes.getByRole('tab',{name:'Wordbank'}).click();
    await confirm(classes.getByRole('button',{name:'Delete hola',exact:true}),false);
    assert.deepEqual((await read()).wordbankVocab,initial.wordbankVocab);
    await confirm(classes.getByRole('button',{name:'Delete hola',exact:true}),true);
    await classes.getByRole('button',{name:'Delete hola',exact:true}).waitFor({state:'detached'});
    assert.deepEqual((await read()).wordbankVocab,[initial.wordbankVocab[1]]);
    await classes.getByRole('tab',{name:'Verbs'}).click();
    await classes.getByText('Tenses learnt (0)',{exact:true}).click();
    await classes.getByRole('checkbox',{name:'Present',exact:true}).check();
    await classes.getByText('Tense preference saved.',{exact:true}).waitFor();
    assert.deepEqual((await read()).wordbankLearnedTenses,{spanish:['present']});
    assert.deepEqual((await read()).wordbankVerbs,initial.wordbankVerbs);
    await classes.getByRole('checkbox',{name:'Present',exact:true}).uncheck();
    assert.deepEqual((await read()).wordbankLearnedTenses,{spanish:[]});
    await classes.getByRole('checkbox',{name:'Future',exact:true}).check();
    await classes.getByText('Tense preference saved.',{exact:true}).waitFor();
    await classes.getByRole('button',{name:'Generate missing conjugations for ser',exact:true}).click();
    const proposal=classes.getByRole('region',{name:'Review generated conjugations'});
    await proposal.getByRole('heading',{name:'Review conjugations for ser'}).waitFor();
    assert.equal(await proposal.getByLabel('yo',{exact:true}).inputValue(),'seré');
    assert.deepEqual((await read()).wordbankVerbs,initial.wordbankVerbs);
    await proposal.getByRole('button',{name:'Discard proposed tables'}).click();
    assert.deepEqual((await read()).wordbankVerbs,initial.wordbankVerbs);
    await classes.getByRole('button',{name:'Generate missing conjugations for ser',exact:true}).click();
    await proposal.getByLabel('yo',{exact:true}).fill('seré ');
    await proposal.getByRole('button',{name:'Save reviewed conjugations'}).click();
    await classes.getByText('Conjugation tables saved. Existing forms were preserved.',{exact:true}).waitFor();
    const reviewed=(await read()).wordbankVerbs[0];
    assert.deepEqual(reviewed.conjugations.present,initial.wordbankVerbs[0].conjugations.present);
    assert.equal(reviewed.conjugations.future.forms[0].form,'seré');
    assert.equal(reviewed.conjugations.future.forms.length,6);
    await confirm(classes.getByRole('button',{name:'Delete ser',exact:true}),true);
    await classes.getByRole('button',{name:'Delete ser',exact:true}).waitFor({state:'detached'});
    assert.deepEqual((await read()).wordbankVerbs,[]);
    await classes.getByRole('tab',{name:'Synonyms'}).click();
    await confirm(classes.getByRole('button',{name:'Delete bonito',exact:true}),true);
    await classes.getByRole('button',{name:'Delete bonito',exact:true}).waitFor({state:'detached'});
    assert.deepEqual((await read()).wordbankSynonyms,[]);
    await confirm(cao.getByRole('button',{name:'Remove Example A',exact:true}),false);
    assert.deepEqual((await read()).caoCourses,initial.caoCourses);
    await confirm(cao.getByRole('button',{name:'Remove Example A',exact:true}),true);
    await cao.getByRole('button',{name:'Remove Example A',exact:true}).waitFor({state:'detached'});
    assert.deepEqual((await read()).caoCourses,[initial.caoCourses[1]]);
    assert.deepEqual((await read()).unrelated,initial.unrelated);
  }finally{await page.close();}
}

async function checkCoursework(browser){
  const page=await openFixture(browser,'./fixtures/coursework.tsx',true);
  try{
    const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
    const initial=await read();
    const area=page.getByRole('region',{name:'Exam tasks and coursework'});
    async function confirm(button,accept){page.once('dialog',dialog=>accept?dialog.accept():dialog.dismiss());await button.click();}
    await area.getByRole('button',{name:'Add coursework',exact:true}).click();
    await area.getByLabel('Coursework subject').selectOption('p');
    await area.getByLabel('Coursework title').fill('Physics investigation');
    await area.getByLabel('Coursework deadline').fill('2027-01-15');
    await area.getByLabel('Coursework notes').fill('Collect observations');
    await area.getByRole('button',{name:'Save coursework',exact:true}).click();
    await area.getByRole('heading',{name:'Physics investigation',exact:true}).waitFor();
    await area.getByRole('button',{name:'Add milestone',exact:true}).click();
    await area.getByLabel('Milestone title').fill('Draft report');
    await area.getByLabel('Milestone deadline').fill('2027-01-10');
    await area.getByRole('button',{name:'Save milestone',exact:true}).click();
    const checkbox=area.getByRole('checkbox',{name:'Draft report',exact:true});
    await checkbox.waitFor();
    const added=await read(),milestone=added.examTasks[0].milestones[0];
    assert.equal(added.tasks[1].id,milestone.taskId);
    assert.equal(added.tasks[1].minutes,45);
    await checkbox.check();
    await page.waitForFunction(async()=>{const {read}=await import('/fixture.js');return read().tasks[1].done===true;});
    assert.equal((await read()).examTasks[0].milestones[0].done,true);
    await area.getByRole('button',{name:'Edit coursework',exact:true}).click();
    assert.equal(await area.getByLabel('Coursework subject').isDisabled(),true);
    await area.getByLabel('Coursework title').fill('Revised investigation');
    await area.getByRole('button',{name:'Save coursework',exact:true}).click();
    await area.getByRole('heading',{name:'Revised investigation',exact:true}).waitFor();
    assert.equal((await read()).examTasks[0].milestones[0].id,milestone.id);
    await page.getByRole('button',{name:'Toggle read-only'}).click();
    assert.equal(await area.getByRole('button',{name:'Add coursework'}).count(),0);
    assert.equal(await area.getByRole('checkbox').count(),0);
    await area.getByText('✓ Draft report',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Toggle read-only'}).click();
    const beforeDelete=await read();
    await confirm(area.getByRole('button',{name:'Delete milestone Draft report'}),false);
    assert.deepEqual(await read(),beforeDelete);
    await confirm(area.getByRole('button',{name:'Delete milestone Draft report'}),true);
    await checkbox.waitFor({state:'detached'});
    assert.deepEqual((await read()).tasks,initial.tasks);
    await area.getByRole('button',{name:'Add milestone',exact:true}).click();
    await area.getByLabel('Milestone title').fill('Final report');
    await area.getByLabel('Milestone deadline').fill('2027-01-14');
    await area.getByRole('button',{name:'Save milestone',exact:true}).click();
    await area.getByRole('checkbox',{name:'Final report',exact:true}).waitFor();
    await area.getByRole('checkbox',{name:'Complete Revised investigation',exact:true}).check();
    await page.waitForFunction(async()=>{const {read}=await import('/fixture.js');return read().examTasks[0].done===true;});
    await confirm(area.getByRole('button',{name:'Delete coursework Revised investigation'}),true);
    await area.getByRole('heading',{name:'Revised investigation',exact:true}).waitFor({state:'detached'});
    assert.deepEqual(await read(),{...initial,examTasks:[]});
  }finally{await page.close();}
}

async function checkTestCreation(browser){
  const page=await openFixture(browser,'./fixtures/coursework.tsx',true);
  try{
    const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
    const area=page.getByRole('region',{name:'Manage tests'});
    await area.getByRole('button',{name:'Add test',exact:true}).click();
    await area.getByLabel('Test subject').selectOption('p');
    await area.getByLabel('Test name').fill('Forces test');
    await area.getByLabel('Test date').fill('2027-01-06');
    assert.equal(await area.getByRole('button',{name:'Save test'}).isDisabled(),true);
    await area.getByLabel('Test date').fill('2027-01-05');
    await area.getByText(/Suggested start: 10:00/).waitFor();
    await area.getByRole('checkbox',{name:'Forces',exact:true}).check();
    await area.getByRole('button',{name:'Save test',exact:true}).click();
    await area.getByRole('button',{name:'Edit test Forces test',exact:true}).waitFor();
    const initial=await read();
    assert.deepEqual(initial.exams[0].sittings,[{subjectId:'p',date:'2027-01-05',time:'10:00',topics:['forces'],topicsUnknown:false}]);
    await page.getByRole('button',{name:'Edit Physics result',exact:true}).click();
    await page.getByLabel('Grade',{exact:true}).selectOption('B');
    await page.getByRole('button',{name:'Save result',exact:true}).click();
    await page.getByRole('button',{name:'Edit Physics result',exact:true}).waitFor();
    assert.equal((await read()).exams[0].sittings[0].result.letter,'B');
    await page.getByLabel('Outcome for Forces',{exact:true}).selectOption('wrong');
    await page.getByText('Topic outcome saved.',{exact:true}).waitFor();
    const graded=await read();
    assert.equal(graded.classTopics[0].rating,'bad');
    assert.equal(graded.exams[0].sittings[0].topicResults.forces,'wrong');
    await area.getByRole('button',{name:'Edit test Forces test',exact:true}).click();
    assert.equal(await area.getByRole('checkbox',{name:'Forces',exact:true}).isDisabled(),true);
    assert.equal(await area.getByLabel('Test subject').isDisabled(),true);
    await area.getByLabel('Test name').fill('Revised forces test');
    await area.getByRole('button',{name:'Save test',exact:true}).click();
    await area.getByRole('button',{name:'Edit test Revised forces test',exact:true}).waitFor();
    const revised=await read();
    assert.equal(revised.exams[0].id,graded.exams[0].id);
    assert.deepEqual(revised.exams[0].sittings,graded.exams[0].sittings);
    await page.getByRole('button',{name:'Toggle read-only'}).click();
    assert.equal(await area.count(),0);
  }finally{await page.close();}
}

async function checkExamSetup(browser){
 const page=await openFixture(browser,'./fixtures/coursework.tsx',true);
 try{
  const area=page.getByRole('region',{name:'Set up examinations'});
  const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
  const initial=await read();
  await area.getByRole('button',{name:'New exam schedule'}).click();
  await area.getByLabel('Exam period start').fill('2027-01-05');
  await area.getByLabel('Exam period end').fill('2027-01-08');
  await area.getByRole('button',{name:'Continue to sittings'}).click();
  await area.getByLabel('Subject 1',{exact:true}).selectOption('p');
  await area.getByRole('checkbox',{name:'Topics unknown 1'}).uncheck();
  await area.getByRole('checkbox',{name:'Forces',exact:true}).check();
  await area.getByRole('button',{name:'Add another sitting'}).click();
  await area.getByLabel('Subject 2',{exact:true}).selectOption('');
  await area.getByLabel('Custom subject 2',{exact:true}).fill('External language');
  await area.getByLabel('Sitting date 2').fill('2027-01-06');
  await area.getByRole('button',{name:'Continue to supervised study'}).click();
  await area.getByRole('button',{name:'Add supervised study'}).click();
  await area.getByLabel('Study start 1').fill('10:00');
  await area.getByLabel('Study end 1').fill('11:00');
  await area.getByRole('button',{name:'Save exam schedule'}).click();
  await area.getByText('Schedule not confirmed. Check dates, overlaps and account status.').waitFor();
  assert.deepEqual(await read(),initial);
  await area.getByLabel('Study start 1').fill('14:00');
  await area.getByLabel('Study end 1').fill('15:00');
  await area.getByRole('button',{name:'Save exam schedule'}).click();
  await area.getByText('Exam schedule saved.',{exact:true}).waitFor();
  const saved=await read(),exam=saved.exams[0],study=saved.events[1];
  assert.equal(exam.kind,'mock');assert.deepEqual(exam.sittings[0].topics,['forces']);
  assert.equal(exam.sittings[1].subjectName,'External language');
  assert.equal(study.examPeriodId,exam.id);assert.equal(study.skippable,false);
  assert.deepEqual(saved.events[0],initial.events[0]);
  await page.getByText('Mock exams',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Edit Physics result',exact:true}).click();
  await page.getByLabel('Grade',{exact:true}).selectOption('A');
  await page.getByRole('button',{name:'Save result',exact:true}).click();
  await page.getByRole('button',{name:'Edit Physics result',exact:true}).waitFor();
  const graded=await read();
  await area.getByRole('button',{name:'Edit exam schedule Mock exams',exact:true}).click();
  await area.getByLabel('Exam period end').fill('2027-01-09');
  await area.getByRole('button',{name:'Continue to sittings'}).click();
  assert.equal(await area.getByLabel('Subject 1',{exact:true}).isDisabled(),true);
  assert.equal(await area.getByRole('checkbox',{name:'Forces',exact:true}).isDisabled(),true);
  await area.getByLabel('Sitting notes 1').fill('Revised exam notes');
  await area.getByRole('button',{name:'Continue to supervised study'}).click();
  assert.equal(await area.getByLabel('Study start 1').isDisabled(),true);
  await area.getByRole('button',{name:'Save exam schedule'}).click();
  await area.getByText('Exam schedule saved.',{exact:true}).waitFor();
  const revised=await read();
  assert.equal(revised.exams[0].id,exam.id);
  assert.equal(revised.exams[0].end,'2027-01-09');
  assert.equal(revised.exams[0].sittings[0].notes,'Revised exam notes');
  assert.deepEqual(revised.exams[0].sittings[0].result,graded.exams[0].sittings[0].result);
  assert.equal(revised.exams[0].sittings[1].subjectId,exam.sittings[1].subjectId);
  assert.deepEqual(revised.events,saved.events);
  await area.getByRole('button',{name:'New exam schedule'}).click();
  await area.getByRole('button',{name:'Cancel exam setup'}).click();
  assert.deepEqual(await read(),revised);
  await page.getByRole('button',{name:'Toggle read-only'}).click();
  assert.equal(await area.count(),0);
  assert.equal(await page.getByRole('button',{name:'Delete assessment Mock exams'}).count(),0);
  await page.getByRole('button',{name:'Toggle read-only'}).click();
  const remove=page.getByRole('button',{name:'Delete assessment Mock exams'});
  page.once('dialog',dialog=>dialog.dismiss());await remove.click();assert.deepEqual(await read(),revised);
  page.once('dialog',dialog=>dialog.accept());await remove.click();
  await page.getByText('Assessment deleted.',{exact:true}).waitFor();
  assert.deepEqual(await read(),{...initial,exams:[]});
 }finally{await page.close();}
}

async function checkExamPhotoAndNewTopics(browser){
 const page=await openFixture(browser,'./fixtures/coursework.tsx',true);
 try{
  const area=page.getByRole('region',{name:'Set up examinations'});
  const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
  const count=()=>page.evaluate(async()=>(await import('/fixture.js')).requestCount());
  const initial=await read();
  const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=400;canvas.height=200;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,400,200);ctx.fillStyle='black';ctx.font='20px sans-serif';ctx.fillText('Physics 5 January 2027',10,40);return canvas.toDataURL('image/png').split(',')[1];});
  await area.getByLabel('Choose exam timetable photo').setInputFiles({name:'timetable.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await area.getByAltText('Prepared exam timetable').waitFor();
  assert.equal(await count(),0);
  await area.getByRole('button',{name:'Extract exam rows',exact:true}).click();
  await area.getByRole('button',{name:'Review in exam setup',exact:true}).waitFor();
  assert.equal(await count(),1);assert.deepEqual(await read(),initial);
  await area.getByRole('button',{name:'Review in exam setup',exact:true}).click();
  await area.getByRole('button',{name:'Continue to sittings',exact:true}).click();
  assert.equal(await area.getByLabel('Subject 1',{exact:true}).inputValue(),'p');
  assert.equal(await area.getByLabel('Sitting date 2').inputValue(),'');
  assert.equal(await area.getByRole('button',{name:'Continue to supervised study'}).isDisabled(),true);
  await area.getByLabel('Sitting date 2').fill('2027-01-05');
  await area.getByLabel('Start time 2').fill('13:00');
  await area.getByLabel('End time 2').fill('14:00');
  await area.getByRole('checkbox',{name:'Topics unknown 1'}).uncheck();
  await area.getByLabel('New topics 1 (one per line)').fill('Motion');
  assert.deepEqual(await read(),initial);
  await area.getByRole('button',{name:'Continue to supervised study'}).click();
  await area.getByRole('button',{name:'Save exam schedule'}).click();
  await area.getByText('Exam schedule saved.',{exact:true}).waitFor();
  const saved=await read(),topic=saved.classTopics.find(t=>t.label==='Motion');
  assert.equal(topic.status,'done');assert.deepEqual(saved.exams[0].sittings[0].topics,[topic.id]);
  assert.equal(saved.exams[0].sittings[1].subjectName,'External subject');
  const tests=page.getByRole('region',{name:'Manage tests'});
  await tests.getByRole('button',{name:'Add test',exact:true}).click();
  await tests.getByLabel('Test subject').selectOption('p');
  await tests.getByLabel('Test name').fill('New topic test');
  await tests.getByLabel('Test date').fill('2027-01-12');
  await tests.getByLabel('New test topics (one per line)').fill('Energy');
  assert.deepEqual(await read(),saved);
  await tests.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(await read(),saved);
 }finally{await page.close();}
}

async function checkCommunityPublication(browser){
 const page=await openFixture(browser,'./fixtures/community-publication.tsx',true);
 try{
  const area=page.getByRole('region',{name:'Community flashcards'});
  const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
  await area.getByRole('button',{name:'Choose deck to publish'}).click();
  await area.getByLabel('Public display name').fill('Test student');
  await area.getByRole('button',{name:'Review publication'}).click();
  const confirm=area.getByRole('button',{name:'Confirm publication'});
  await confirm.waitFor();assert.equal(await confirm.isDisabled(),true);
  assert.equal((await read()).row,null);assert.equal((await read()).snapshot.flashcardDecks[0].isPrivate,true);
  await area.getByRole('checkbox',{name:'I want to share this deck and display name with signed-in Community users'}).check();
  await confirm.click();await area.getByText('Public copy published.',{exact:true}).waitFor();
  const published=await read();assert.equal(published.row.owner_name,'Test student');assert.equal(published.row.snapshot.cards[0].learning,undefined);assert.equal(published.snapshot.flashcardDecks[0].isPrivate,false);
  await area.getByRole('button',{name:'Browse Community'}).click();
  await area.getByRole('button',{name:'Preview Algebra'}).click();
  const unpublish=area.getByRole('button',{name:'Make private and unpublish'});
  await unpublish.waitFor();page.once('dialog',d=>d.dismiss());await unpublish.click();assert.equal((await read()).snapshot.flashcardDecks[0].isPrivate,false);
  page.once('dialog',d=>d.accept());await unpublish.click();await area.getByText('Deck made private and public copy removed.',{exact:true}).waitFor();
  const removed=await read();assert.equal(removed.row,null);assert.equal(removed.snapshot.flashcardDecks[0].isPrivate,true);assert.deepEqual(removed.snapshot.flashcardDecks[0].cards,published.snapshot.flashcardDecks[0].cards);
 }finally{await page.close();}
}

async function checkFeatureRequests(browser){
 const page=await openFixture(browser,'./fixtures/feature-requests.tsx',true);
 try{
  const area=page.getByRole('region',{name:'Feature request board'});
  const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
  await area.getByText('More practice',{exact:true}).waitFor();
  assert.equal(await area.getByRole('button',{name:'Vote · 2',exact:true}).isDisabled(),true);
  assert.equal(await area.getByLabel('Feature title').count(),0);
  await page.evaluate(async()=>(await import('/fixture.js')).login());
  await area.getByRole('button',{name:'Vote · 2',exact:true}).click();
  await area.getByRole('button',{name:'Remove vote · 3',exact:true}).click();
  await area.getByRole('button',{name:'Vote · 2',exact:true}).waitFor();
  assert.deepEqual((await read()).writes.map(w=>w.args.p_voted),[true,false]);
  await area.getByLabel('Feature title').fill('Study notes');
  await area.getByLabel('What should it do?').fill('Add a new study notebook.');
  await area.getByRole('button',{name:'Submit suggestion'}).click();
  await area.getByText('Suggestion submitted for moderation. It will appear only after approval.',{exact:true}).waitFor();
  assert.equal(await area.getByLabel('Feature title').inputValue(),'');
  assert.equal((await read()).writes.length,3);
  await area.getByLabel('Feature title').fill('Private draft');
  await page.evaluate(async()=>(await import('/fixture.js')).logout());
  await area.getByText('Sign in to suggest or vote on features.',{exact:true}).waitFor();
  await page.evaluate(async()=>(await import('/fixture.js')).login());
  await area.getByLabel('Feature title').waitFor();
  assert.equal(await area.getByLabel('Feature title').inputValue(),'');
 }finally{await page.close();}
}

async function checkCloset(browser){
 const page=await openFixture(browser,'./fixtures/closet.tsx',true);
 try{
  const area=page.getByRole('region',{name:'Sparky’s Closet'});
  const read=()=>page.evaluate(async()=>(await import('/fixture.js')).read());
  const buy=area.getByRole('button',{name:'Unlock Mathematics · 50 coins',exact:true});
  await buy.waitFor();page.once('dialog',d=>d.dismiss());await buy.click();assert.equal((await read()).coins,100);
  page.once('dialog',d=>d.accept());await buy.click();
  await area.getByRole('button',{name:'Preview Mathematics',exact:true}).waitFor();assert.equal((await read()).coins,50);
  assert.equal(await area.getByRole('button',{name:'Unlock Forest · 60 coins',exact:true}).isDisabled(),true);
  page.once('dialog',d=>d.accept());await area.getByRole('button',{name:'Unlock Quiet Reading · 30 coins',exact:true}).click();
  await area.getByRole('button',{name:'Preview Quiet Reading',exact:true}).waitFor();
  await area.getByRole('button',{name:'Preview Mathematics',exact:true}).click();
  await area.getByText('Mathematics saved.',{exact:true}).waitFor();
  const saved=await read();assert.equal(saved.coins,20);assert.equal(saved.closetPreviewPose,'sub_maths');assert.deepEqual(saved.tasks,[{id:'unchanged'}]);
 }finally{await page.close();}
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
  await checkConcurrentSettings(browser);
  console.log('Verified stale preference conflicts, offline reads and reconnect across two Chromium tabs.');
  await checkGuestImport(browser);
  console.log('Verified explicit guest review, cancellation and insert-only confirmation in Chromium.');
  await checkSelectiveGuestImport(browser);
  console.log('Verified private selective guest deck import into an existing account in Chromium.');
  await checkSavedReview(browser);
  console.log('Verified saved review rehydration, answer placement and sign-out isolation in Chromium.');
  await checkReviewWithMarking(browser);
  console.log('Verified rejected AI output, explicit review confirmation and saved history in Chromium.');
  await checkAdaptiveFeed(browser);
  console.log('Verified persistent Smart Test refill, invalid AI output, guarded marks and sign-out isolation in Chromium.');
  await checkDiagramFeed(browser);
  console.log('Verified diagram label masking, two-image marking, rejected invalid grade and preserved source geometry in Chromium.');
  await checkCourseInsights(browser);
  console.log('Verified native curriculum Insights import, invalid source/ID rejection, account saves and sign-out isolation in Chromium.');
  await checkWordbankAI(browser);
  console.log('Verified reviewed translations, exact-source semantic search, alternatives and atomic vocabulary photo import in Chromium.');
  await checkDirtyRecovery(browser);
  console.log('Verified recovery comparison, stale export rejection and preserved dirty work in Chromium.');
  await checkAccountDraftRecovery(browser);
  console.log('Verified native draft copy, owner isolation, confirmed account save and untouched original in Chromium.');
  await checkPaperAccount(browser);
  console.log('Verified paper answer opening, guarded saving and preservation of competing drafts in Chromium.');
  await checkAuthForms(browser);
  console.log('Verified native auth forms, validation and fixed-origin redirect requests in Chromium.');
  await checkAccountSetup(browser);
  console.log('Verified native subject onboarding and preservation of existing account settings in Chromium.');
  await checkAccountHistory(browser);
  console.log('Verified metadata-only account history listing, selected download and sign-out isolation in Chromium.');
  await checkMathsHelper(browser);
  console.log('Verified Maths Helper structured responses, modes, follow-up context and sign-out isolation in Chromium.');
  await checkSparky(browser);
  console.log('Verified Sparky opt-in context, proposal discard, stale revision, confirmed task creation and sign-out isolation in Chromium.');
  await checkScopedRecordDeletion(browser);
  console.log('Verified confirmed topic, wordbank and CAO deletion, reviewed conjugations and cancellation in Chromium.');
  await checkCoursework(browser);
  console.log('Verified coursework and linked planner milestone creation, completion, cancellation and deletion in Chromium.');
  await checkTestCreation(browser);
  console.log('Verified manual test creation, class-time validation and grade-preserving edits in Chromium.');
  await checkExamSetup(browser);
  console.log('Verified multi-subject examination setup, linked supervised study and atomic rejection in Chromium.');
  await checkExamPhotoAndNewTopics(browser);
  console.log('Verified review-only photo extraction, required uncertain dates and atomic inline topic creation in Chromium.');
  await checkCommunityPublication(browser);
  console.log('Verified explicit Community publication consent and owner-scoped unpublication in Chromium.');
  await checkFeatureRequests(browser);
  console.log('Verified moderated feature request submission, vote removal, guest restrictions and sign-out isolation in Chromium.');
  await checkCloset(browser);
  console.log('Verified confirmed closet purchases, subject expressions, saved previews and insufficient coin protection in Chromium.');
  await checkNotebook(browser);
  console.log('Verified notebook formatting, layout, margins and preserved unsupported legacy content in Chromium.');
  await checkSharedCopies(browser);
  console.log('Verified owner-scoped shared copies, recovery comparison and independent source failures in Chromium.');
} finally {
  await browser.close();
}
