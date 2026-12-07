import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { createStudySettingsWriter } from '../../preview/src/data/study-settings-writer.ts';
import { createStudyGuestImport } from '../../preview/src/data/study-guest-import.ts';
import { createReviewCheckpoint } from '../../preview/src/features/flashcards/review-checkpoint.ts';
import { createDeckBackupRecovery } from '../../preview/src/data/study-deck-backup-recovery.ts';
import { createStudyRecovery } from '../../preview/src/data/study-recovery.ts';

const modulePath = process.env.STUDY_PGLITE_MODULE;
const account = '11111111-1111-4111-8111-111111111111';
const otherAccount = '22222222-2222-4222-8222-222222222222';
const newAccount = '33333333-3333-4333-8333-333333333333';
const stamp = expression => `to_char(${expression} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

test('existing PostgreSQL policies and RPC protect state writes, account history and old shared-set listings', {
  skip: !modulePath && 'Set STUDY_PGLITE_MODULE to an installed PGlite entry point'
}, async () => {
  const { PGlite } = await import(pathToFileURL(modulePath).href);
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create function auth.email() returns text language sql stable as $$ select 'disposable@example.test'::text $$;
      create table public.watch_pairing_codes(code text, user_id uuid, expires_at timestamptz);
    `);
    for (const migration of [
      '0001_study_state.sql',
      '0002_grant_study_state_privileges.sql',
      '0020_request_limits.sql',
      '0021_guard_study_state_writes.sql'
    ]) {
      await db.exec(await fs.readFile(new URL('../../supabase/migrations/' + migration, import.meta.url), 'utf8'));
    }
    await db.exec(await fs.readFile(new URL(
      '../../supabase/rollout/revoke_legacy_state_writes.sql', import.meta.url
    ), 'utf8'));
    const historySource = await fs.readFile(new URL('../../supabase/migrations/0011_study_state_history.sql', import.meta.url), 'utf8');
    const cronStart = historySource.indexOf('-- Enables scheduled SQL jobs');
    assert.ok(cronStart > 0, 'History policies must precede the hosted scheduling extension.');
    await db.exec(historySource.slice(0, cronStart));
    const sharingSource = await fs.readFile(new URL('../../supabase/migrations/0015_flashcard_sharing_and_stats.sql', import.meta.url), 'utf8');
    const statsStart = sharingSource.indexOf('-- user_public_stats:');
    assert.ok(statsStart > 0, 'Shared sets must precede public study stats.');
    await db.exec(sharingSource.slice(0, statsStart));

    const saved = JSON.parse(await fs.readFile(new URL('../fixtures/legacy-flashcard-state.json', import.meta.url), 'utf8'));
    await db.query('insert into auth.users values ($1), ($2), ($3)', [account, otherAccount, newAccount]);
    await db.query('insert into public.study_state(user_id, state) values ($1, $3::jsonb), ($2, $3::jsonb)',
      [account, otherAccount, JSON.stringify(saved)]);
    await db.query('insert into public.study_state_history(user_id,state) values ($1, $3::jsonb), ($2, $3::jsonb)',
      [account, otherAccount, JSON.stringify(saved)]);
    for (const [id, label] of [[account, 'fixture-a'], [otherAccount, 'fixture-b']]) {
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
      await db.query('insert into public.shared_flashcard_sets(share_code, topic, deck_snapshot) values ($1, $1, $2::jsonb)',
        [label, JSON.stringify({ cards: [] })]);
    }

    await db.exec('set role anon');
    await assert.rejects(db.query('select public.save_study_state($1, $2::jsonb, null)',
      [account, JSON.stringify(saved)]), /permission denied/);
    await db.exec('reset role; set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [account]);
    const readable = (await db.query('select user_id from public.study_state')).rows;
    assert.deepEqual(readable, [{ user_id: account }]);
    assert.deepEqual((await db.query('select user_id from public.study_state_history')).rows, [{ user_id: account }]);
    assert.deepEqual((await db.query('select owner_id, topic from public.shared_flashcard_sets')).rows,
      [{ owner_id: account, topic: 'fixture-a' }]);
    await assert.rejects(db.query('delete from public.study_state_history'), /permission denied/);

    await assert.rejects(db.query('select public.save_study_state($1, $2::jsonb, null)',
      [otherAccount, JSON.stringify(saved)]), /Invalid account or study data/);
    await assert.rejects(db.query('update public.study_state set state = state'), /permission denied/);

    async function readCloud(id = account) {
      const row = (await db.query(`select user_id, state, ${stamp('updated_at')} as revision
        from public.study_state where user_id = $1`, [id])).rows[0];
      return { status: 'ready', ownerId: row.user_id, revision: row.revision, snapshot: row.state };
    }
    let dropReceipt = false;
    const client = {
      async rpc(name, input) {
        assert.equal(name, 'save_study_state');
        const result = await db.query(`select ${stamp('public.save_study_state($1, $2::jsonb, $3)')} as revision`,
          [input.p_user_id, JSON.stringify(input.p_state), input.p_expected_updated_at]);
        if (dropReceipt) throw new Error('Simulated connection loss after PostgreSQL returned');
        return { data: result.rows[0].revision, error: null };
      }
    };
    const storage = { getItem: () => null };
    const writer = cloud => createStudySettingsWriter(client, { getSnapshot: () => ({
      status: 'account', accountId: account, cloud, local: { status: 'absent' }, guestReview: null
    }) }, storage);
    const firstBaseline = await readCloud();
    const secondBaseline = await readCloud();
    const first = await writer(firstBaseline).setSidebarMode('expanded');
    assert.equal(first.status, 'saved');
    assert.notEqual(first.revision, firstBaseline.revision);
    assert.deepEqual(await writer(secondBaseline).setSidebarMode('collapsed'), { status: 'conflict' });
    assert.deepEqual((await readCloud()).snapshot, { ...saved, settings: { ...saved.settings, sidebarMode: 'expanded' } });

    dropReceipt = true;
    const latestWriter = writer(await readCloud());
    assert.deepEqual(await latestWriter.setSidebarMode('collapsed'), { status: 'unconfirmed' });
    assert.deepEqual(await latestWriter.setSidebarMode('collapsed'), { status: 'blocked', reason: 'reload' });
    dropReceipt = false;
    assert.deepEqual(await writer(await readCloud()).setSidebarMode('collapsed'), { status: 'unchanged' });

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [newAccount]);
    const guestState = JSON.parse(await fs.readFile(new URL('../fixtures/legacy-review-state.json', import.meta.url), 'utf8'));
    const guestPayload = { ...guestState, subjects: saved.subjects, fixtureGuestField: 'keep' };
    const review = { snapshot: guestPayload, payload: JSON.stringify(guestPayload) };
    const importSource = { getItem: key => key === 'simple-study-v1' ? review.payload : null };
    const firstSession = {
      status: 'account', accountId: newAccount, cloud: { status: 'absent' }, guestReview: review
    };
    const firstImport = createStudyGuestImport(client, { getSnapshot: () => firstSession }, importSource);
    const nextPayload = { ...guestPayload, fixtureGuestField: 'competing change' };
    const nextReview = { snapshot: nextPayload, payload: JSON.stringify(nextPayload) };
    const competingSession = {
      status: 'account', accountId: newAccount, cloud: { status: 'absent' }, guestReview: nextReview
    };
    const competingImport = createStudyGuestImport(client, { getSnapshot: () => competingSession },
      { getItem: key => key === 'simple-study-v1' ? nextReview.payload : null });
    assert.deepEqual((await db.query('select user_id from public.study_state')).rows, []);
    assert.equal((await firstImport.confirm(review)).status, 'saved');
    assert.deepEqual(await competingImport.confirm(nextReview), { status: 'conflict' });
    const privateGuestPayload = {
      ...guestPayload, flashcardDecks: guestPayload.flashcardDecks.map(deck => ({ ...deck, isPrivate: true }))
    };
    assert.deepEqual((await db.query('select state from public.study_state')).rows, [{ state: privateGuestPayload }]);

    const reviewWriter = cloud => createReviewCheckpoint(client, { getSnapshot: () => ({
      status: 'account', accountId: newAccount, cloud, local: { status: 'absent' }, guestReview: null
    }) }, storage);
    const reviewWinner = reviewWriter(await readCloud(newAccount));
    const reviewPeer = reviewWriter(await readCloud(newAccount));
    const winner = reviewWinner.prepare('legacy-session').checkpoint;
    const peer = reviewPeer.prepare('legacy-session').checkpoint;
    const grade = { score: 0.9, missing: [], feedback: 'Correct' };
    dropReceipt = true;
    assert.deepEqual(await reviewWinner.save(winner, grade), { status: 'unconfirmed' });
    assert.deepEqual(await reviewWinner.save(winner, grade), { status: 'blocked', reason: 'reload' });
    dropReceipt = false;
    assert.deepEqual(await reviewPeer.save(peer, { ...grade, score: 0.1 }), { status: 'conflict' });
    const finalReview = await readCloud(newAccount);
    assert.equal(finalReview.snapshot.flashcardLearning.reviewHistory.at(-1).id, winner.entryId);
    assert.equal(finalReview.snapshot.flashcardLearning.savedSessions[0].currentResult.score, 0.9);
    assert.deepEqual(finalReview.snapshot.flashcardLearning.savedSessions[1], guestPayload.flashcardLearning.savedSessions[1]);
    assert.deepEqual(reviewWriter(finalReview).prepare('legacy-session'), { status: 'blocked', reason: 'cursor' });

    const partialReview = { snapshot: saved, payload: JSON.stringify(saved) };
    const partialState = { status: 'account', accountId: newAccount, cloud: finalReview, guestReview: partialReview };
    const selective = () => createStudyGuestImport(client, { getSnapshot: () => partialState }, {
      getItem: key => key === 'simple-study-v1' ? partialReview.payload : null
    });
    const deckId = saved.flashcardDecks[0].id;
    assert.equal((await selective().confirmSelectedDecks(partialReview, [deckId])).status, 'saved');
    assert.deepEqual(await selective().confirmSelectedDecks(partialReview, [deckId]), { status: 'conflict' });
    const updatedDecks = await readCloud(newAccount);
    assert.deepEqual(updatedDecks.snapshot, {
      ...finalReview.snapshot,
      flashcardDecks: [...finalReview.snapshot.flashcardDecks, { ...saved.flashcardDecks[0], isPrivate: true }]
    });

    const previousDeck = { ...saved.flashcardDecks[0], id: 'archived-deck', topic: 'Archived arithmetic',
      cards: [{ id: 'archived-card', front: 'Three plus three', back: 'Six' }] };
    const previous = JSON.stringify({ settings: {}, flashcardDecks: [previousDeck] });
    const backupStorage = { getItem: key => key === 'simple-study-v1:recovery:' + newAccount ? previous : null };
    const archiveState = { status: 'account', accountId: newAccount, cloud: updatedDecks };
    const archiveSession = { getSnapshot: () => archiveState };
    const recovery = createStudyRecovery(archiveSession, backupStorage);
    const backup = recovery.reviewSavedBackup().backup;
    const restore = () => createDeckBackupRecovery(client, archiveSession, backupStorage, recovery, { export: () => null });
    const winnerRestore = restore();
    const staleRestore = restore();
    const source = { kind: 'device', backup };
    assert.equal((await winnerRestore.restore(winnerRestore.prepare(source).review, [previousDeck.id])).status, 'saved');
    assert.deepEqual(await staleRestore.restore(staleRestore.prepare(source).review, [previousDeck.id]), { status: 'conflict' });
    assert.deepEqual((await readCloud(newAccount)).snapshot, {
      ...updatedDecks.snapshot, flashcardDecks: [...updatedDecks.snapshot.flashcardDecks, { ...previousDeck, isPrivate: true }]
    });

    await db.exec('reset role');
    const otherRow = (await db.query('select state from public.study_state where user_id = $1', [otherAccount])).rows[0];
    assert.deepEqual(otherRow.state, saved);
  } finally {
    await db.close();
  }
});
