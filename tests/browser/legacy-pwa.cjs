const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.STUDY_PLAYWRIGHT_MODULE || 'playwright');
const guestClient = require('../fixtures/guest-supabase.cjs');
const legacyFlashcards = require('../fixtures/legacy-flashcard-state.json');

const publicSdk = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
const mobileDeck = '[data-action="open-flashcard-deck"][data-deck="fixture-deck"]';
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'
};

async function serveVariant(root) {
  let offline = false;
  const updatedWorkers = new Set();
  const server = http.createServer(async (request, response) => {
    if (offline) {
      response.destroy();
      return;
    }
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relative = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    try {
      let body;
      if (pathname === '/cache-fixture.html') {
        body = '<!doctype html><title>Cache fixture</title>';
      } else {
        body = await fs.readFile(path.join(root, relative));
        if (relative === '/index.html' || relative === '/mobile/index.html') {
          const html = body.toString();
          const sdkTag = `<script src="${publicSdk}"></script>`;
          assert.ok(html.includes(sdkTag), 'The fixture must replace the production SDK script');
          body = html.replace(sdkTag, () => `<script>${guestClient}</script>`);
        }
        if (updatedWorkers.has(pathname)) {
          body = body.toString().replace(/const CACHE_NAME = '([^']+)';/, "const CACHE_NAME = '$1-fixture-update';");
        }
      }
      response.setHeader('content-type', mime[path.extname(relative)] || 'application/octet-stream');
      response.setHeader('cache-control', 'no-cache');
      response.end(body);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500);
      response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    disconnect() { offline = true; },
    reconnect() { offline = false; },
    update(pathname) { updatedWorkers.add(pathname); },
    close() { return new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
  };
}

async function cacheHas(page, name, pathname) {
  await page.waitForFunction(async ([name, pathname]) => {
    const cache = await caches.open(name);
    return Boolean(await cache.match(pathname));
  }, [name, pathname]);
}

async function checkScope(browser, root, variant, pathname, worker, cacheName, oldCache, siblingCache) {
  const local = await serveVariant(root);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
  });
  try {
    await context.addInitScript(state => {
      if (!localStorage.getItem('pwa-fixture-seeded')) {
        localStorage.setItem('simple-study-v1', JSON.stringify(state));
        localStorage.setItem('pwa-fixture-seeded', '1');
      }
    }, legacyFlashcards);
    const seedPage = await context.newPage();
    await seedPage.goto(local.origin + '/cache-fixture.html');
    await seedPage.evaluate(async () => {
      for (const name of ['simple-study-v7', 'simple-study-mobile-v5', 'fixture-unrelated']) {
        const cache = await caches.open(name);
        await cache.put('/cache-fixture.html', new Response('fixture'));
      }
    });
    await seedPage.close();

    const installPage = await context.newPage();
    installPage.setDefaultTimeout(8000);
    await installPage.goto(local.origin + pathname);
    await installPage.waitForFunction(async worker => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return registrations.some(registration => registration.active?.state === 'activated'
        && new URL(registration.active.scriptURL).pathname === worker);
    }, worker);
    await cacheHas(installPage, cacheName, pathname);
    await cacheHas(installPage, cacheName, '/course-spec-feature.js.gz.b64');
    await installPage.close();

    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    const localFailures = [];
    page.on('requestfailed', request => {
      if (request.url().startsWith(local.origin)) {
        localFailures.push([new URL(request.url()).pathname, request.failure()?.errorText]);
      }
    });
    // A worker can report "activated" just before the browser assigns clients to
    // it. Allow new navigations during that handoff, then require the exact scope.
    let controllerPath;
    for (let attempt = 0; attempt < 4; attempt++) {
      await page.goto(local.origin + pathname);
      controllerPath = await page.evaluate(() => {
        const controller = navigator.serviceWorker.controller;
        return controller ? new URL(controller.scriptURL).pathname : null;
      });
      if (controllerPath === worker) break;
    }
    assert.equal(controllerPath, worker, 'Expected the activated worker to control the visit');
    if (pathname === '/mobile/') await page.locator(mobileDeck).waitFor();
    else await page.locator('#app .page').first().waitFor();
    await cacheHas(page, cacheName, pathname === '/mobile/' ? '/mobile/manifest.json' : '/manifest.json');

    local.disconnect();
    try {
      const response = await page.goto(local.origin + pathname + '?offline-fixture');
      assert.equal(response.status(), 200);
      assert.equal(response.fromServiceWorker(), true);
      assert.ok((await response.text()).includes('window.supabase = { createClient'));
      assert.deepEqual(pageErrors, [], JSON.stringify(localFailures));
      if (pathname === '/mobile/') {
        await page.locator(mobileDeck).tap();
        await page.getByRole('heading', { name: 'Fixture Arithmetic', exact: true }).waitFor();
      } else {
        await page.locator('#app .page').first().waitFor();
      }
    } finally {
      local.reconnect();
    }

    local.update(worker);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration(location.href);
      await registration.update();
    });
    const updatedCache = cacheName + '-fixture-update';
    await page.waitForFunction(async ([oldName, newName]) => {
      const names = await caches.keys();
      return names.includes(newName) && !names.includes(oldName);
    }, [cacheName, updatedCache]);
    await cacheHas(page, updatedCache, pathname);
    const names = await page.evaluate(() => caches.keys());
    assert.ok(names.includes('fixture-unrelated'));
    assert.ok(!names.includes(oldCache));
    assert.ok(names.includes(siblingCache));
    assert.equal(await page.evaluate(() =>
      JSON.parse(localStorage.getItem('simple-study-v1')).flashcardDecks[0].id), 'fixture-deck');
    console.log(`${variant} ${pathname}: registered, cached, opened offline and updated`);
    await page.close();
  } finally {
    await context.close();
    await local.close();
  }
}

async function main() {
  const [artifacts] = process.argv.slice(2);
  assert.ok(artifacts, 'Pass the directory containing lc/ and jc/ static outputs');
  const browser = await chromium.launch({
    executablePath: process.env.STUDY_CHROME_BIN,
    // Any request outside the loopback fixture must fail, including requests from workers.
    args: ['--disable-background-networking', '--proxy-server=http://127.0.0.1:9']
  });
  try {
    for (const variant of ['lc', 'jc']) {
      const root = path.join(artifacts, variant);
      await checkScope(browser, root, variant, '/', '/sw.js', 'simple-study-v8',
        'simple-study-v7', 'simple-study-mobile-v5');
      await checkScope(browser, root, variant, '/mobile/', '/mobile/sw.js', 'simple-study-mobile-v6',
        'simple-study-mobile-v5', 'simple-study-v7');
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
