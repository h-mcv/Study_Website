import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const [bundle] = await build({
  configFile: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false,
    rolldownOptions: { output: { codeSplitting: false } },
    lib: { entry: fileURLToPath(new URL('./fixtures/account-appearance.tsx', import.meta.url)), formats: ['es'] }
  }
});
const chunk = bundle.output.find(asset => asset.type === 'chunk');
assert.ok(chunk);
const css = bundle.output.filter(asset => asset.type === 'asset' && asset.fileName.endsWith('.css'))
  .map(asset => Buffer.from(asset.source).toString('utf8')).join('\n');
const browser = await chromium.launch({ executablePath: process.env.STUDY_CHROME_BIN });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(7500);
  const origin = 'https://account-appearance.example.test';
  const unexpected = [];
  page.on('pageerror', error => unexpected.push(String(error)));
  await page.route('**/*', route => {
    switch (route.request().url()) {
      case origin + '/': return route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="stylesheet" href="/fixture.css"><div id="app"></div><script type="module" src="/fixture.js"></script>' });
      case origin + '/fixture.js': return route.fulfill({ contentType: 'application/javascript', body: chunk.code });
      case origin + '/fixture.css': return route.fulfill({ contentType: 'text/css', body: css });
      default: unexpected.push(route.request().url()); return route.abort();
    }
  });
  await page.goto(origin);

  const theme = name => page.getByRole('group', { name: 'Appearance' }).getByRole('button', { name });
  const timetable = name => page.getByRole('group', { name: 'Timetable style' }).getByRole('button', { name });
  const savedSnapshots = () => page.evaluate(async () => (await import('/fixture.js')).savedSnapshots());
  const checkSelected = button => button.and(page.locator('[aria-pressed=true]')).waitFor();

  await checkSelected(theme('☀ Light'));
  assert.equal(await page.getByRole('group', { name: 'Timetable style' }).getByRole('button').count(), 10);
  const help=page.getByRole('button',{name:'Help: Timetable style',exact:true});
  assert.equal(await help.getAttribute('aria-expanded'),'false');
  await help.click();
  await page.getByRole('note').getByText('The classic rounded time-grid (default).',{exact:true}).waitFor();
  await help.click();
  assert.equal(await help.getAttribute('aria-expanded'),'false');
  assert.equal(await page.getByLabel('Site colour').count(), 0);
  assert.equal(await page.getByLabel('Timetable colour').count(), 0);
  assert.deepEqual(await savedSnapshots(), []);
  const rows = await page.locator('.settings-dialog-body').evaluate(node => Array.from(node.children, child => child.textContent));
  assert.match(rows[0], /Appearance.*Timetable style.*Sidebar/s);
  assert.equal(rows[1], 'Interleaved account controls');
  assert.match(rows[2], /Notifications.*Chat notifications.*Dyslexia-friendly.*Flashcard audio.*Flashcard focus mode/s);

  await theme('🎨 Colour').click();
  await checkSelected(theme('🎨 Colour'));
  await checkSelected(timetable('Monochrome'));
  const siteColour = page.getByLabel('Site colour');
  const timetableColour = page.getByLabel('Timetable colour');
  assert.equal(await siteColour.inputValue(), '#e93d82');
  assert.equal(await timetableColour.inputValue(), '#e93d82');
  await siteColour.evaluate(node => {
    node.value = '#244477';
    node.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal((await savedSnapshots()).length, 1);
  await siteColour.dispatchEvent('change');
  await page.waitForFunction(() => document.querySelectorAll('input[type=color]')[1]?.value === '#244477');
  assert.equal(await siteColour.inputValue(), '#244477');
  await timetable('Agenda').click();
  await checkSelected(timetable('Agenda'));
  assert.equal(await timetableColour.count(), 0);
  await theme('🎨 Colour').click();
  await checkSelected(timetable('Monochrome'));

  const sidebar = page.getByRole('button', { name: 'Always collapsed' });
  await sidebar.focus();
  await page.keyboard.press('Enter');
  await checkSelected(sidebar);
  const toggles = [
    ['Enable browser notifications', 'notificationsEnabled', true],
    ['Enable desktop notifications for chat', 'chatNotificationsEnabled', true],
    ['Slow down guided tours', 'dyslexiaMode', true],
    ['Speak flashcard terms aloud', 'flashcardTtsEnabled', false],
    ['Hide navigation during flashcard sessions', 'flashcardFocusMode', true]
  ];
  for (const [label, key, expected] of toggles) {
    await page.getByRole('checkbox', { name: label }).click();
    await page.waitForFunction(async ([key, expected]) => (await import('/fixture.js')).savedSnapshots().at(-1)?.settings[key] === expected, [key, expected]);
  }
  assert.equal(await page.evaluate(async () => (await import('/fixture.js')).notificationPrompts()), 2);

  await theme('☾ Dark').click();
  await page.waitForFunction(() => document.querySelector('fieldset[aria-label="Appearance and layout"]').disabled);
  assert.equal(await theme('🎨 Colour').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByRole('button', { name: 'Refresh fixture account' }).isDisabled(), true);
  await page.evaluate(async () => (await import('/fixture.js')).finishWrite());
  await checkSelected(theme('☾ Dark'));
  assert.equal(await siteColour.count(), 0);

  const beforeLostReceipt = (await savedSnapshots()).length;
  await page.evaluate(async () => (await import('/fixture.js')).loseNextReceipt());
  await theme('☀ Light').click();
  await page.getByRole('status').getByText(/could not be confirmed/).waitFor();
  assert.equal(await theme('☾ Dark').getAttribute('aria-pressed'), 'true');
  assert.equal(await theme('☀ Light').isDisabled(), true);
  assert.equal((await savedSnapshots()).length, beforeLostReceipt);
  await page.getByRole('button', { name: 'Refresh fixture account' }).click();
  assert.equal(await theme('☀ Light').isEnabled(), true);
  const last = (await savedSnapshots()).at(-1);
  assert.deepEqual(last.settings.unrelated, { default: true });
  assert.deepEqual(last.subjects, [{ id: 'keep-subject' }]);
  assert.deepEqual(last.flashcardDecks, [{ id: 'keep-deck' }]);
  assert.deepEqual(unexpected, []);
  console.log('Original Settings choices, keyboard and toggle saves, colour changes, shared locks and missing receipts verified with synthetic data.');
} finally {
  await browser.close();
}
