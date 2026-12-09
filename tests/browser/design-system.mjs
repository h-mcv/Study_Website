import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';

const temporary = await mkdtemp(path.join(os.tmpdir(), 'study-design-test-'));
const screenshots = process.env.STUDY_DESIGN_SCREENSHOTS;
const sizes = [390, 768, 1200];
let browser;

async function checkCatalogue(page, origin, brand, width) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    errors.push(`Unexpected request: ${route.request().url()}`);
    return route.abort();
  });
  await page.goto(origin);
  await page.getByRole('link', { name: 'Design system' }).click();
  await page.getByRole('heading', { name: `${brand} UI`, exact: true }).waitFor();
  const catalogue = page.getByRole('navigation', { name: 'Component catalogue' });
  const chooser = page.getByRole('combobox', { name: 'Component family' });
  const demo = page.getByRole('region', { name: 'Component example' });
  const narrow = width < 641;
  assert.equal(narrow ? await chooser.locator('option:not(:disabled)').count() : await catalogue.getByRole('button').count(), 50);

  async function pick(id) {
    if (narrow) await chooser.selectOption(id);
    else await catalogue.getByRole('button', { name: new RegExp(`^${id} ·`) }).click();
    await page.getByRole('heading', { name: new RegExp(`^${id} ·`) }).waitFor();
    assert.ok(await demo.locator('.sl-ui > div > *').count(), `${brand} ${id} demo mounts`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${brand} ${id} at ${width}px`);
  }

  const tokens = page.getByRole('button', { name: 'Design token editor' });
  const theme = page.getByRole('group', { name: 'Theme', exact: true });
  async function setTheme(name) {
    await tokens.click();
    await theme.getByRole('button', { name, exact: true }).click();
    await tokens.click();
  }

  for (const mode of ['Light', 'Dark']) {
    await setTheme(mode);
    for (let id = 1; id <= 50; id++) await pick(String(id).padStart(2, '0'));
    await page.locator('.sl-preview svg').first().waitFor();
    if (screenshots) {
      await pick(width === 390 ? '40' : width === 768 ? '30' : '19');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(screenshots, `${brand}-${width}-${mode.toLowerCase()}.png`), fullPage: true });
    }
  }

  if (width === 390) {
    const search = page.getByLabel('Search components', { exact: true });
    await search.fill('projectile');
    assert.equal(await chooser.locator('option:not(:disabled)').count(), 1);
    await search.fill('');
    await pick('01');
    await demo.getByRole('button', { name: 'primary', exact: true }).tap();
    await demo.getByText('primary action selected').waitFor();
    await pick('04');
    const multi=demo.getByRole('group',{name:'Subjects for practice'});
    await multi.getByRole('searchbox',{name:'Filter subjects for practice',exact:true}).fill('music');
    await multi.getByRole('checkbox',{name:'Music',exact:true}).check();
    await multi.getByRole('searchbox',{name:'Filter subjects for practice',exact:true}).fill('');
    assert.equal(await multi.getByRole('checkbox',{name:'Physics',exact:true}).isDisabled(),true);
    await multi.getByRole('button',{name:'Remove Music'}).tap();
    assert.equal(await multi.getByRole('checkbox',{name:'Physics',exact:true}).isDisabled(),false);
    await pick('05');
    const vertical=demo.getByRole('tablist',{name:'Vertical subject tabs'});
    await vertical.getByRole('tab',{name:'Mathematics'}).focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await vertical.getByRole('tab',{name:'Music'}).getAttribute('aria-selected'),'true');
    assert.ok(await vertical.getByRole('tab',{name:'Music'}).evaluate(node=>document.activeElement===node));
    await pick('06');
    const low=demo.getByRole('slider',{name:'Minimum duration range'});
    const high=demo.getByRole('slider',{name:'Maximum duration range'});
    await low.focus();
    await page.keyboard.press('End');
    assert.equal(await low.inputValue(),'45');
    await high.focus();
    await page.keyboard.press('Home');
    assert.equal(await high.inputValue(),'45');
    await pick('19');
    const area = demo.getByRole('switch', { name: 'Show area' });
    await area.focus();
    await page.keyboard.press('Space');
    assert.equal(await area.getAttribute('aria-checked'), 'true');
    assert.equal(await area.evaluate(node => getComputedStyle(node).transitionDuration), '0s');
    await demo.getByLabel('Inspect observation',{exact:true}).selectOption('3');
    await demo.getByRole('cell',{name:'Not available',exact:true}).waitFor();
    await demo.getByRole('cell',{name:'63',exact:true}).waitFor();
    await demo.getByText('Example target: 70 (dashed reference)',{exact:true}).waitFor();
    await pick('20');
    await demo.getByLabel('Bar arrangement',{exact:true}).selectOption('grouped');
    const horizontal=demo.getByRole('switch',{name:'Horizontal bars'});
    await horizontal.tap();
    assert.equal(await horizontal.getAttribute('aria-checked'),'true');
    const legend=demo.getByRole('group',{name:'Visible chart series'});
    const maths=legend.getByRole('button',{name:'Maths',exact:true});
    await maths.tap();
    assert.equal(await maths.getAttribute('aria-pressed'),'false');
    await maths.tap();
    assert.equal(await maths.getAttribute('aria-pressed'),'true');
    await demo.getByLabel('Bar arrangement',{exact:true}).selectOption('percent');
    await pick('15');
    const trigger = demo.getByRole('button', { name: 'dialog', exact: true });
    await trigger.tap();
    const dialog = demo.getByRole('dialog', { name: 'Preview editor' });
    await dialog.getByLabel('Draft').fill('Device-only example');
    await page.keyboard.press('Escape');
    await dialog.getByText('Discard unsaved changes?').waitFor();
    await dialog.getByRole('button', { name: 'Keep editing' }).tap();
    assert.equal(await dialog.getByLabel('Draft').inputValue(), 'Device-only example');
    await dialog.getByRole('button', { name: 'Close dialog' }).tap();
    await dialog.getByRole('button', { name: 'Discard changes' }).tap();
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await trigger.evaluate(node => document.activeElement === node));
  }

  if (width === 1200) {
    await pick('49');
    await demo.locator('math-field').waitFor();
    await demo.locator('.sl-math-preview math').waitFor({ state: 'attached' });
    await demo.getByRole('button', { name: 'LaTeX', exact: true }).click();
    const source = demo.getByRole('textbox', { name: 'Edit formula' });
    const invalid = '\\href{https://example.test}{Blocked}';
    await source.fill(invalid);
    await demo.getByText(/external-resource commands/).first().waitFor();
    assert.equal(await source.inputValue(), invalid);
    assert.equal(await demo.locator('.sl-math-preview a').count(), 0);
    await tokens.click();
    await page.getByRole('button', { name: 'Export JSON' }).click();
    const config = page.getByLabel('Import or export token JSON');
    const values = JSON.parse(await config.inputValue());
    await config.fill(JSON.stringify({ ...values, radius: 16, accent: '#0f766e' }));
    await page.getByRole('button', { name: 'Import preview' }).click();
    assert.equal(await demo.locator('.sl-ui').evaluate(node => node.style.getPropertyValue('--sl-radius')), '16px');
  }
  assert.deepEqual(errors, [], `${brand} ${width}px browser errors`);
}

try {
  if (screenshots) await mkdir(screenshots, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
  process.env.STUDY_DESIGN_PREVIEW = '1';
  for (const [variant, brand] of [['lc', 'StudyLC'], ['jc', 'StudyJC']]) {
    process.env.SITE_VARIANT = variant;
    const outDir = path.join(temporary, variant);
    await build({ logLevel: 'error', build: { outDir } });
    const server = await preview({ logLevel: 'error', build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
    try {
      const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
      for (const width of sizes) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width === 390, reducedMotion: 'reduce' });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(5000);
          await checkCatalogue(page, origin, brand, width);
        } finally { await context.close(); }
      }
      console.log(`${brand}: 50 component families mounted in both themes at 390, 768 and 1200px.`);
    } finally { await new Promise(resolve => server.httpServer.close(resolve)); }
  }
} finally {
  await browser?.close();
  await rm(temporary, { recursive: true, force: true });
}
