import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import sites from '../../config/site-variants.json' with { type: 'json' };

const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'study-preview-test-'));
let browser;
const flashcardBackup = await fs.readFile(new URL('../fixtures/legacy-flashcard-state.json', import.meta.url));

async function checkFlashcards(page) {
  const file = page.getByLabel('Open flashcard backup');
  await file.setInputFiles({ name: 'study-backup.json', mimeType: 'application/json', buffer: flashcardBackup });
  const deck = page.getByRole('button', { name: /Fixture Arithmetic/ });
  await deck.waitFor();
  await page.getByText('Skipped decks: 1', { exact: false }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Fixture Recovery/ }).count(), 0);
  const search = page.getByRole('searchbox', { name: 'Search decks' });
  await search.fill('another subject');
  await page.getByText('No matching decks.').waitFor();
  await search.fill('mathematics');
  await deck.click();
  await page.getByText('Two plus two', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByText('Four', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Next card' }).click();
  await page.getByText('Three plus three', { exact: true }).waitFor();
  assert.equal(await page.getByText('Four', { exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Clear backup' }).click();
  assert.equal(await page.getByText('Three plus three', { exact: true }).count(), 0);
  await file.setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await page.getByText(/could not be read as a StudyLC/).waitFor();
  assert.equal(await deck.count(), 0);
}

async function checkMatrix(page, site, origin) {
  await page.getByRole('link', { name: 'Matrix calculator' }).click();
  assert.equal(new URL(page.url()).pathname, '/tools/matrix-calculator');
  assert.equal(await page.title(), `Matrix calculator | ${site.brand} Preview`);
  const calculate = page.getByRole('button', { name: 'Calculate' });
  await calculate.click();
  const cells = page.getByRole('cell');
  assert.deepEqual(await cells.allTextContents(), ['4', '4', '10', '8']);
  const operation = page.getByLabel('Operation');
  await operation.selectOption('determinant');
  assert.equal(await page.getByLabel('Matrix B').isVisible(), false);
  await calculate.click();
  assert.deepEqual(await cells.allTextContents(), ['-2']);
  await operation.selectOption('inverse');
  await page.getByLabel('Matrix A').fill('1 2\n2 4');
  await calculate.click();
  await page.getByText('This matrix is singular.').waitFor();
  assert.equal(await cells.count(), 0);
  assert.equal((await page.goto(origin + '/tools/matrix-calculator')).status(), 200);
  await page.getByRole('heading', { name: 'Matrix calculator' }).waitFor();
}

async function closeServer(server) {
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

async function checkVariant(variant, site) {
  process.env.SITE_VARIANT = variant;
  const output = path.join(temporary, variant);
  await build({ build: { outDir: output } });
  assert.equal(await fs.readFile(path.join(output, 'sw.js')).catch(error => error.code), 'ENOENT');
  const server = await preview({
    build: { outDir: output },
    preview: { host: '127.0.0.1', port: 0, strictPort: true }
  });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const unexpectedRequests = [];
  try {
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      unexpectedRequests.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(origin);
    assert.equal(response.status(), 200);
    assert.match(await response.text(), /name="robots" content="noindex, nofollow"/);
    assert.equal(await page.title(), `${site.brand} Preview`);
    await page.getByRole('heading', { name: `${site.brand} Preview`, exact: true }).waitFor();
    await page.getByLabel('Appearance').selectOption('dark');
    assert.equal(await page.locator('.preview-shell').getAttribute('data-theme'), 'dark');

    if (variant === 'hub') {
      assert.equal(await page.getByRole('link', { name: 'Open StudyLC' }).getAttribute('href'), sites.lc.origin + '/');
      assert.equal(await page.getByRole('link', { name: 'Open StudyJC' }).getAttribute('href'), sites.jc.origin + '/');
      assert.equal((await page.request.get(origin + '/mobile/')).status(), 404);
      assert.equal((await page.request.get(origin + '/tools/matrix-calculator')).status(), 404);
    } else {
      assert.equal(await page.getByRole('link', { name: `Open ${site.brand}`, exact: true }).getAttribute('href'), site.origin + '/');
      await checkFlashcards(page);
      await page.getByRole('link', { name: 'Mobile', exact: true }).click();
      assert.equal(new URL(page.url()).pathname, '/mobile/');
      assert.equal(await page.title(), `${site.brand} Mobile Preview`);
      await page.getByRole('heading', { name: `${site.brand} Mobile Preview`, exact: true }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Mobile', exact: true }).getAttribute('aria-current'), 'page');
      assert.equal(await page.getByRole('link', { name: `Open ${site.brand} Mobile` }).getAttribute('href'), site.origin + '/mobile/');
      await checkFlashcards(page);
      assert.equal((await page.reload()).status(), 200);
      await page.getByRole('heading', { name: `${site.brand} Mobile Preview`, exact: true }).waitFor();
      await page.goBack();
      await page.getByRole('heading', { name: `${site.brand} Preview`, exact: true }).waitFor();
      await checkMatrix(page, site, origin);
    }
    assert.equal((await page.request.get(origin + '/scientific-calculator')).status(), 404);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(unexpectedRequests, []);
    console.log(`${variant}: built preview served and verified`);
  } finally {
    await context.close();
    await closeServer(server.httpServer);
  }
}

try {
  browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
  for (const [variant, site] of Object.entries(sites)) await checkVariant(variant, site);
} finally {
  await browser?.close();
  await fs.rm(temporary, { recursive: true, force: true });
}
