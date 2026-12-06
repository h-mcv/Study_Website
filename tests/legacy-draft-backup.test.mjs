import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const key = id => 'fc-draft-backup:' + id;
const draft = (id, owner, savedAt = 50) => ({
  _backupId: id, _backupUserId: owner, _backupSavedAt: savedAt,
  subjectId: 'fixture-maths', topic: 'Draft fixture', cards: [{ front: 'Two plus two', back: 'Four' }]
});

for (const path of ['index.html', 'mobile/index.html']) {
  const html = await fs.readFile(path, 'utf8');
  const start = html.indexOf('function fcPersistDraftBackupNow()');
  const end = html.indexOf("document.addEventListener('input', fcScheduleDraftBackup", start);
  assert.ok(start >= 0 && end > start);

  function harness(records, openDraft = null) {
    const indexed = new Map(records.map(record => [record._backupId, record]));
    const fallback = new Map(records.map(record => [key(record._backupId), JSON.stringify(record)]));
    const timers = [];
    let completeRequest;
    const context = vm.createContext({
      Date: { now: () => 100 },
      openDraft,
      console,
      clearTimeout: id => timers.push(id),
      localStorage: {
        get length() { return fallback.size; },
        key: index => [...fallback.keys()][index],
        getItem: id => fallback.get(id) ?? null,
        setItem: (id, value) => fallback.set(id, value),
        removeItem: id => fallback.delete(id)
      },
      fcOpenDraftBackupDb: async () => ({
        transaction(name, mode) {
          assert.equal(name, 'drafts');
          assert.ok(mode === 'readwrite' || mode === 'readonly');
          const tx = {
            objectStore() {
              return {
                get(id) {
                  const request = {};
                  completeRequest = () => {
                    request.result = indexed.get(id);
                    request.onsuccess();
                    tx.oncomplete();
                  };
                  return request;
                },
                index(name) {
                  assert.equal(name, 'subjectId');
                  return { getAll(subjectId) {
                    const request = {};
                    completeRequest = () => {
                      request.result = [...indexed.values()].filter(item => item.subjectId === subjectId);
                      request.onsuccess();
                    };
                    return request;
                  } };
                },
                put(record) {
                  indexed.set(record._backupId, record);
                  queueMicrotask(() => tx.oncomplete());
                },
                delete(id) { indexed.delete(id); }
              };
            }
          };
          return tx;
        }
      })
    });
    vm.runInContext(`
      let fcDraftBackupTimer = 15, fcDraftModalRequest = 0, currentUser = { id: 'fixture-a' };
      let flashcardCreateDraft = openDraft, modal = { kind: 'flashcard-create' };
      ${html.slice(start, end)}
      globalThis.switchOwner = next => { fcQuarantineOpenDraft(); currentUser = { id: next }; };
      globalThis.inspectEditor = () => ({ flashcardCreateDraft, modal });
    `, context);
    return {
      indexed, fallback, timers,
      deleteSaved: context.fcClearSavedDraftBackup,
      restore: context.fcLoadDraftBackup,
      switchOwner: context.switchOwner,
      inspectEditor: context.inspectEditor,
      async finishIndexedDb() {
        await new Promise(resolve => setImmediate(resolve));
        completeRequest?.();
      }
    };
  }

  test(`${path}: saving one draft keeps every other subject backup`, async () => {
    const saved = draft('fixture-current', 'fixture-a');
    const others = [draft('fixture-sibling', 'fixture-a'), draft('fixture-private', 'fixture-b'), draft('fixture-old', undefined)];
    const { indexed, fallback, timers, deleteSaved, finishIndexedDb } = harness([saved, ...others]);
    deleteSaved(saved);
    await finishIndexedDb();
    assert.deepEqual([...indexed.values()], others);
    assert.deepEqual([...fallback.keys()], others.map(record => key(record._backupId)));
    assert.deepEqual(timers, [15]);
  });

  test(`${path}: draft cleanup keeps newer or different-owner copies with the same ID`, async () => {
    const saved = draft('fixture-current', 'fixture-a');
    const newer = draft('fixture-current', 'fixture-a', 101);
    const foreign = draft('fixture-current', 'fixture-b');
    for (const retained of [newer, foreign]) {
      const { indexed, fallback, deleteSaved, finishIndexedDb } = harness([retained]);
      deleteSaved(saved);
      await finishIndexedDb();
      assert.equal(indexed.get('fixture-current'), retained);
      assert.equal(fallback.get(key('fixture-current')), JSON.stringify(retained));
    }
  });

  test(`${path}: cleanup with no ID leaves legacy drafts available`, async () => {
    const saved = draft('fixture-old', undefined);
    const { indexed, fallback, timers, deleteSaved, finishIndexedDb } = harness([saved]);
    deleteSaved({ subjectId: saved.subjectId });
    await finishIndexedDb();
    assert.equal(indexed.size, 1);
    assert.equal(fallback.size, 1);
    assert.deepEqual(timers, []);
  });

  test(`${path}: restore skips foreign backups and keeps scanning after a corrupt fallback`, async () => {
    const foreign = draft('fixture-private', 'fixture-b', 99);
    const untagged = draft('fixture-old', undefined, 60);
    const result = harness([foreign]);
    result.fallback.set(key('fixture-invalid'), '{');
    result.fallback.set(key(untagged._backupId), JSON.stringify(untagged));
    const pending = result.restore('fixture-maths');
    await result.finishIndexedDb();
    assert.equal((await pending)._backupId, 'fixture-old');
    assert.ok(result.fallback.has(key('fixture-invalid')));
  });

  test(`${path}: account switch backs up the old editor and invalidates a delayed restore`, async () => {
    const open = draft('fixture-open', undefined);
    const result = harness([draft('fixture-old', 'fixture-a')], open);
    const pending = result.restore('fixture-maths');
    result.switchOwner('fixture-b');
    await result.finishIndexedDb();
    assert.equal(await pending, null);
    const editor = result.inspectEditor();
    assert.equal(editor.flashcardCreateDraft, null);
    assert.equal(editor.modal, null);
    assert.equal(result.indexed.get('fixture-open')._backupUserId, 'fixture-a');
    assert.deepEqual(JSON.parse(JSON.stringify(result.indexed.get('fixture-open').cards)), open.cards);
  });
}
