import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';
import { isStagingSmokeRequest, readStagingAuthConfig } from './staging-auth-config.mjs';

const production = await Promise.all(['../../index.html', '../../mobile/index.html', '../../supabase/config.toml']
  .map(path => readFile(new URL(path, import.meta.url), 'utf8')));
const productionRefs = new Set(production.flatMap(source => [
  ...Array.from(source.matchAll(/https:\/\/([a-z0-9]{20})\.supabase\.co\b/g), match => match[1]),
  ...Array.from(source.matchAll(/\bproject_id\s*=\s*"([a-z0-9]{20})"/g), match => match[1])
]));
const config = readStagingAuthConfig(process.env, productionRefs);
const sdk = await readFile(config.bundle, 'utf8');
const [bundle] = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: {
      entry: fileURLToPath(new URL('../../preview/src/data/study-session.ts', import.meta.url)),
      formats: ['es']
    }
  }
});
const source = bundle.output.find(asset => asset.type === 'chunk');
assert.ok(source, 'The study session bundle must be available.');
const fixtureOrigin = 'https://staging-auth.studylc.test';
const browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === fixtureOrigin) {
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>StudyLC staging check</title>' });
      if (url.pathname === '/session.js') return route.fulfill({ contentType: 'application/javascript', body: source.code });
      if (url.pathname === '/sdk.js') return route.fulfill({ contentType: 'application/javascript', body: sdk });
      return route.abort();
    }
    return isStagingSmokeRequest(config.origin, url, request.method()) ? route.continue() : route.abort();
  });

  async function createTab() {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(fixtureOrigin);
    await page.addScriptTag({ url: fixtureOrigin + '/sdk.js' });
    await page.evaluate(async ({ origin, key }) => {
      const { createStudySession } = await import('/session.js');
      const client = globalThis.supabase.createClient(origin, key, {
        auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
      });
      const session = createStudySession(client, localStorage);
      globalThis.stagingFixture = {
        snapshot() {
          const current = session.getSnapshot();
          if (current.status !== 'account') return { status: current.status };
          return {
            status: current.status,
            id: current.accountId,
            owner: current.cloud.status === 'ready' ? current.cloud.ownerId : null
          };
        },
        async signIn(credentials) {
          const { data, error } = await client.auth.signInWithPassword(credentials);
          return error ? null : data.user?.id ?? null;
        },
        async signOut() {
          await client.auth.signOut({ scope: 'local' });
        },
        async canReadOwner(id) {
          const { data, error } = await client.from('study_state').select('user_id').eq('user_id', id).maybeSingle();
          return error ? 'error' : data === null ? 'hidden' : 'visible';
        }
      };
    }, { origin: config.origin, key: config.key });
    return page;
  }

  const first = await createTab();
  const second = await createTab();
  async function expectGuest(page) {
    await page.waitForFunction(() => globalThis.stagingFixture.snapshot().status === 'guest');
  }
  async function expectAccount(page, id) {
    await page.waitForFunction(account => {
      const state = globalThis.stagingFixture.snapshot();
      return state.status === 'account' && state.id === account && state.owner === account;
    }, id);
  }
  try {
    await Promise.all([expectGuest(first), expectGuest(second)]);
    const firstId = await first.evaluate(credentials => globalThis.stagingFixture.signIn(credentials), config.first);
    assert.ok(firstId, 'Disposable staging account A could not sign in.');
    await Promise.all([expectAccount(first, firstId), expectAccount(second, firstId)]);
    const secondId = await second.evaluate(credentials => globalThis.stagingFixture.signIn(credentials), config.second);
    assert.ok(secondId, 'Disposable staging account B could not sign in.');
    assert.notEqual(firstId, secondId, 'Test accounts must have distinct identities.');
    await Promise.all([expectAccount(first, secondId), expectAccount(second, secondId)]);
    assert.equal(await first.evaluate(id => globalThis.stagingFixture.canReadOwner(id), firstId), 'hidden');
    await first.evaluate(() => globalThis.stagingFixture.signOut());
    await Promise.all([expectGuest(first), expectGuest(second)]);
    const relogin = await first.evaluate(credentials => globalThis.stagingFixture.signIn(credentials), config.first);
    assert.equal(relogin, firstId);
    await Promise.all([expectAccount(first, firstId), expectAccount(second, firstId)]);
    assert.equal(await second.evaluate(id => globalThis.stagingFixture.canReadOwner(id), secondId), 'hidden');
    console.log('Verified staging account reads, bidirectional ownership restrictions and cross-tab auth propagation.');
  } finally {
    await first.evaluate(() => globalThis.stagingFixture.signOut()).catch(() => {});
  }
} finally {
  await browser.close();
}
