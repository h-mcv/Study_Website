import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { isStagingSmokeRequest, readStagingAuthConfig } from './staging-auth-config.mjs';
import { checkStagingWrites } from './staging-writes-check.mjs';
import { checkStructuredOffline } from './staging-structured-check.mjs';

const staging = 'qsvttqhjbrxoqynwvqwt';
assert.equal(process.env.STUDY_STAGING_PROJECT_REF, staging, 'Use the isolated StudyLC staging project.');
const config = readStagingAuthConfig(process.env, new Set(['rlwfxvnwekkyfslxltus']));
const writes = process.argv.includes('--write');
if (writes && [config.first, config.second].some(account =>
  !/^studylc-smoke-[ab]-[0-9a-f]{12}@example\.test$/.test(account.email))) {
  throw new Error('Use only the disposable StudyLC smoke-test accounts for staging writes.');
}
process.env.SITE_VARIANT = 'lc';
process.env.VITE_STUDY_STAGING_PUBLIC_KEY = config.key;
const directory = await mkdtemp(path.join(os.tmpdir(), 'study-hosted-preview-'));
let browser;
let server;
try {
  await build({ logLevel: 'error', build: { outDir: directory } });
  server = await preview({
    logLevel: 'error', build: { outDir: directory },
    preview: { host: '127.0.0.1', port: 0, strictPort: true }
  });
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const unexpected = [];
  const guard = route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) return route.continue();
    if (isStagingSmokeRequest(config.origin, url, request.method())) return route.continue();
    if (url.origin === config.origin && ['/rest/v1/study_state_history', '/rest/v1/shared_flashcard_sets',
      '/rest/v1/community_decks', '/rest/v1/announcements'].includes(url.pathname) && ['GET', 'OPTIONS'].includes(request.method())) return route.continue();
    // Analytics are intentionally intercepted in the hosted smoke; never add persistent activity rows during a read-only smoke.
    if(url.origin===config.origin&&url.pathname==='/rest/v1/feature_events'&&['POST','OPTIONS'].includes(request.method())){
      const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'*'};
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
      const body=request.postDataJSON();assert.deepEqual(Object.keys(body).sort(),['event','meta','user_id']);assert.equal(body.meta,null);return route.fulfill({status:201,headers,body:''});
    }
    if (writes && url.origin === config.origin && url.pathname === '/rest/v1/rpc/save_study_state'
      && ['POST', 'OPTIONS'].includes(request.method())) return route.continue();
    const audio = /^\/storage\/v1\/object\/music-audio\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.mp3$/.exec(url.pathname);
    if (writes && url.origin === config.origin && audio
      && ['GET', 'POST', 'OPTIONS'].includes(request.method())) return route.continue();
    unexpected.push(url.origin + url.pathname);
    return route.abort();
  };
  await context.route('**/*', guard);

  async function open(pathname, scope = context) {
    const page = await scope.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin + pathname);
    const account = page.getByRole('region', { name: 'Staging account' });
    await account.getByRole('button', { name: 'Open staging account' }).click();
    await account.getByLabel('Staging email').waitFor();
    return { page, account };
  }

  async function signIn(account, credentials) {
    await account.getByLabel('Staging email').fill(credentials.email);
    await account.getByLabel('Staging password').fill(credentials.password);
    await account.getByRole('button', { name: 'Sign in to staging' }).click();
  }

  async function expectTask(account, expected, other) {
    await account.getByRole('button', { name: 'Tasks and study plan' }).click();
    await account.getByText(expected, { exact: true }).waitFor();
    assert.equal(await account.getByText(other, { exact: true }).count(), 0);
    await account.getByRole('button', { name: 'Add task' }).waitFor();
  }

  const web = await open('/');
  const mobile = await open('/mobile/');
  try {
    await signIn(web.account, config.first);
    await Promise.all([web, mobile].map(({ account }) => expectTask(account, 'Synthetic study task A', 'Synthetic study task B')));
    await context.setOffline(true);
    for (const { account } of [web, mobile]) {
      await account.getByText('Reconnect to view staging account data.').waitFor();
      assert.equal(await account.getByText('Synthetic study task A', { exact: true }).count(), 0);
    }
    await context.setOffline(false);
    await Promise.all([web, mobile].map(({ account }) => expectTask(account, 'Synthetic study task A', 'Synthetic study task B')));
    await web.account.getByRole('button', { name: 'Recovery copies' }).click();
    await web.account.getByRole('button', { name: 'Find older account copies' }).click();
    await web.account.getByRole('button', { name: /View backup from/ }).first().click();
    const historyDownload = web.page.waitForEvent('download');
    await web.account.getByRole('button', { name: 'Download account backup' }).click();
    const history = JSON.parse(await readFile(await (await historyDownload).path(), 'utf8'));
    assert.equal(history.tasks[0].id, 'fixture-a');
    await web.account.getByRole('button', { name: 'Find older shared sets' }).click();
    await web.account.getByRole('button', { name: /View Synthetic shared deck/ }).first().waitFor();
    await web.account.getByRole('button', { name: 'Find community copies' }).click();
    await web.account.getByRole('button', { name: 'View Hosted recovery fixture (Maths)' }).click();
    const sharedDownload = web.page.waitForEvent('download');
    await web.account.getByRole('button', { name: 'Download shared copy' }).click();
    const shared = JSON.parse(await readFile(await (await sharedDownload).path(), 'utf8'));
    assert.equal(shared.snapshot.cards[0].id, 'staging-card');
    let changes;
    if (writes) {
      const separate = await browser.newContext({ serviceWorkers: 'block' });
      try {
        await separate.route('**/*', guard);
        const device = await open('/mobile/', separate);
        await signIn(device.account, config.first);
        changes = await checkStagingWrites({ web, device, stageOrigin: config.origin });
        await checkStructuredOffline({ web, device, deckName: changes.renamed });
        await device.account.getByRole('button', { name: 'Sign out of staging' }).click();
      } finally { await separate.close(); }
    }

    await web.account.getByRole('button', { name: 'Sign out of staging' }).click();
    await Promise.all([web, mobile].map(({ account }) => account.getByLabel('Staging email').waitFor()));
    assert.equal(await mobile.account.getByText('Synthetic study task A', { exact: true }).count(), 0);
    await signIn(mobile.account, config.second);
    await Promise.all([web, mobile].map(async ({ account }) => {
      await account.getByRole('button', { name: 'Planner', exact: true }).click();
      await expectTask(account, 'Synthetic study task B', 'Synthetic study task A');
      if (changes) assert.equal(await account.getByText(changes.title, { exact: true }).count(), 0);
    }));
    assert.deepEqual(unexpected, []);
    console.log('Verified the built React staging planner and recovery views, web/mobile session propagation and account switching.');
    if (writes) console.log('Verified hosted planner conflicts and lost receipts, private flashcard edits, and persistent tests across separate browsers.');
    if (writes) console.log('Verified structured edits, offline durability and preservation of competing deck copies in staging.');
  } finally {
    await mobile.account.getByRole('button', { name: 'Sign out of staging' }).click({ timeout: 2000 }).catch(() => {});
  }
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => {
    server.httpServer.close(resolve);
    server.httpServer.closeAllConnections();
  });
  await rm(directory, { recursive: true, force: true });
}
