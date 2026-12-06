const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.STUDY_PLAYWRIGHT_MODULE || 'playwright');
const legacyFlashcards = require('../fixtures/legacy-flashcard-state.json');

const guestClient = `
  const empty = {
    select: () => empty, eq: () => empty, in: () => empty, not: () => empty,
    order: () => empty, limit: () => empty, gte: () => empty, is: () => empty,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (...args) => Promise.resolve({ data: [], error: null, count: 0 }).then(...args)
  };
  window.supabase = { createClient: () => ({
    from: () => empty,
    auth: {
      onAuthStateChange: callback => {
        queueMicrotask(() => callback('INITIAL_SESSION', null));
        return { data: { subscription: { unsubscribe() {} } } };
      }
    },
    rpc: async () => ({ data: null, error: null })
  }) };
`;

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg'
};
const sites = [
  ['lc', 'StudyLC', 'studylc.vercel.app'],
  ['jc', 'StudyJC', 'studyjc.vercel.app'],
  ['hub', 'SpeedyStudy', 'speedystudy.vercel.app']
];
const studyCases = [
  { name: 'home', pathname: '/', heading: 'Study smarter, not just harder.' },
  { name: 'calculator', pathname: '/scientific-calculator', heading: 'Scientific Calculator' },
  { name: 'calculator-dark', pathname: '/scientific-calculator', heading: 'Scientific Calculator', dark: true },
  { name: 'mobile', pathname: '/mobile/', heading: 'Study smarter, not just harder.', mobile: true },
  { name: 'mobile-review', pathname: '/mobile/', heading: 'Flashcards', mobile: true, review: true }
];

async function swipe(card, endX, endY) {
  await card.evaluate((element, [x, y]) => {
    const start = new Touch({ identifier: 1, target: element, clientX: 180, clientY: 160 });
    const end = new Touch({ identifier: 1, target: element, clientX: x, clientY: y });
    element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start], changedTouches: [start] }));
    element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [end] }));
  }, [endX, endY]);
}

async function checkMobileReview(page) {
  const deck = page.locator('[data-action="open-flashcard-deck"][data-deck="fixture-deck"]');
  await page.getByText('Some flashcard data needs recovery.', { exact: true }).waitFor();
  await deck.tap();
  await page.getByRole('heading', { name: 'Fixture Arithmetic', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Flip through' }).tap();
  const card = page.getByRole('button', { name: 'Flip card' });
  const count = page.locator('.fc-count');
  assert.equal(await count.textContent(), '1 / 3');
  await card.tap();
  assert.ok(await card.evaluate(element => element.classList.contains('flipped')));
  assert.match(await card.locator('.back').textContent(), /Four/);

  await swipe(card, 80, 160);
  assert.equal(await count.textContent(), '2 / 3', 'One left swipe should advance exactly one card');
  assert.match(await card.locator('.front').textContent(), /Three plus three/);
  await swipe(card, 280, 160);
  assert.equal(await count.textContent(), '1 / 3');
  await swipe(card, 100, 300);
  assert.equal(await count.textContent(), '1 / 3', 'A predominantly vertical gesture should not move the deck');
  await page.getByRole('button', { name: 'Exit', exact: true }).tap();
  await page.getByRole('heading', { name: 'Fixture Arithmetic', exact: true }).waitFor();
  await page.getByRole('button', { name: 'All decks' }).tap();
  await deck.waitFor();
  await page.reload();
  await deck.waitFor();
}

async function checkPage(browser, artifacts, captures, site, testCase) {
  const [variant, brand, domain] = site;
  const { name, pathname, heading, dark, mobile, review } = testCase;
  const origin = `https://${variant}.example.test`;
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    isMobile: Boolean(mobile), hasTouch: Boolean(mobile), deviceScaleFactor: 1,
    reducedMotion: review ? 'reduce' : 'no-preference'
  });
  const errors = [];
  let fulfilled = 0;
  let blocked = 0;
  try {
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.endsWith('/supabase.js')) {
        await route.fulfill({ contentType: 'application/javascript', body: guestClient });
        return;
      }
      if (url.origin !== origin || route.request().method() !== 'GET') {
        blocked++;
        await route.abort();
        return;
      }
      // Emulate only the configured rewrite used by this test. Preview tests
      // must still cover rewrite precedence and actual Vercel behaviour.
      let target = url.pathname;
      if (target === '/scientific-calculator') target = '/index.html';
      if (target.endsWith('/')) target += 'index.html';
      try {
        const body = await fs.readFile(path.join(artifacts, variant, target));
        fulfilled++;
        await route.fulfill({ contentType: mime[path.extname(target)] || 'application/octet-stream', body });
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        await route.fulfill({ status: 404, body: 'Missing local fixture' });
      }
    });
    if (dark || review) {
      await context.addInitScript(state => {
        if (sessionStorage.getItem('legacy-baseline-seeded')) return;
        localStorage.setItem('simple-study-v1', JSON.stringify(state));
        sessionStorage.setItem('legacy-baseline-seeded', '1');
      }, review ? legacyFlashcards : { settings: { theme: 'dark' } });
    }
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(origin + pathname, { waitUntil: 'load' });
    assert.equal(response.status(), 200);
    assert.ok((await page.title()).includes(brand));
    await page.getByRole('heading', { name: heading, exact: true }).first().waitFor({ timeout: 5000 });
    if (!mobile) {
      const canonical = await page.locator('link[rel=canonical]').first().getAttribute('href');
      assert.equal(new URL(canonical).href, `https://${domain}${pathname}`);
    }
    if (dark) assert.ok(await page.locator('body.dark').count(), 'Expected guest dark theme to apply');
    if (captures) {
      await page.screenshot({ path: path.join(captures, `${variant}-${name}.png`), animations: 'disabled', timeout: 5000 });
    }
    if (pathname === '/scientific-calculator') {
      for (const key of ['2', '+', '3', '=']) {
        await page.locator(`[data-action="digital-calc-key"][data-key="${key}"]`).click({ timeout: 5000 });
      }
      assert.equal(await page.locator('.mh-calc-history-item strong').first().textContent(), '5');
    }
    if (review) await checkMobileReview(page);
    assert.deepEqual(errors, []);
    const domContentLoadedMs = await page.evaluate(() =>
      Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
    console.log(JSON.stringify({ variant, name, fulfilled, blocked, domContentLoadedMs }));
  } finally {
    await context.close();
  }
}

async function main() {
  const [artifacts, captures] = process.argv.slice(2);
  assert.ok(artifacts, 'Pass the directory containing lc/, jc/ and hub/ static outputs');
  if (captures) await fs.mkdir(captures, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.STUDY_CHROME_BIN,
    args: ['--disable-background-networking']
  });
  try {
    console.log(`Chromium ${browser.version()}`);
    for (const site of sites) {
      const cases = site[0] === 'hub' ? [{ name: 'home', pathname: '/', heading: 'SpeedyStudy' }] : studyCases;
      for (const testCase of cases) await checkPage(browser, artifacts, captures, site, testCase);
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
