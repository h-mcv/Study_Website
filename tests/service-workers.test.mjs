import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const origin = 'https://study.invalid';

for (const path of ['sw.js', 'mobile/sw.js']) {
  const script = fs.readFileSync(path, 'utf8');

  function worker(response = new Response('public asset')) {
    const calls = [];
    const handlers = {};
    const cache = {
      async match(request) { calls.push(['match', request]); },
      async put(request, value) { calls.push(['put', request, await value.text()]); }
    };
    vm.runInNewContext(script, {
      self: {
        registration: { scope: origin + '/' },
        location: { origin },
        addEventListener(name, callback) { handlers[name] = callback; }
      },
      caches: { async open(name) { calls.push(['open', name]); return cache; } },
      fetch: async () => response,
      URL, Response, console
    });
    function request(url, options) {
      let pending;
      const req = new Request(url, options);
      if (options?.document) Object.defineProperty(req, 'destination', { value: 'document' });
      handlers.fetch({
        request: req,
        respondWith(result) { pending = result; },
        waitUntil() {}
      });
      return pending;
    }
    return { calls, request };
  }

  test(`${path}: authenticated and off-origin non-CDN requests bypass Cache Storage`, () => {
    const sw = worker();
    assert.equal(sw.request(origin + '/fixture', { headers: { authorization: 'Bearer fixture-only' } }), undefined);
    assert.equal(sw.request('https://api.invalid/fixture'), undefined);
    assert.equal(sw.request('https://cdn.jsdelivr.net/fixture.js', { credentials: 'include' }), undefined);
    for (const pathname of [
      '/?code=one-time-fixture', '/mobile/?token_hash=fixture', '/?error_description=fixture',
      '/mobile/?STATE=fixture', '/mobile/?auth=oauth', '/auth/callback', '/mobile/auth/callback', '/api/profile',
      '/mobile/api/session', '/?access_token=fixture', '/?refresh_token=fixture'
    ]) {
      assert.equal(sw.request(origin + pathname), undefined, pathname);
    }
    assert.equal(sw.request('https://cdn.jsdelivr.net/fixture.js?token=fixture'), undefined);
    assert.equal(sw.request(origin + '/assets/react-abc.js'), undefined);
    assert.equal(sw.request(origin + '/mobile/react-preview-sw.js'), undefined);
    assert.equal(sw.request(origin + '/mobile/icon-192.png'), undefined);
    if (path === 'sw.js') assert.equal(sw.request(origin + '/mobile/'), undefined);
    assert.deepEqual(sw.calls, []);
  });

  test(`${path}: private or non-cacheable responses are not stored`, async () => {
    for (const cacheControl of ['private, max-age=60', 'public, no-store', 'private="fixture-header"']) {
      const sw = worker(new Response('fixture', { headers: { 'cache-control': cacheControl } }));
      assert.equal(await (await sw.request(origin + '/fixture')).text(), 'fixture');
      assert.ok(sw.calls.some(([kind]) => kind === 'match'));
      assert.ok(sw.calls.every(([kind]) => kind !== 'put'));
    }
  });


  test(`${path}: a React shell passes through without rewriting or replacing the legacy offline shell`, async () => {
    const shell = '<!doctype html><html data-surface="mobile"><head></head><body><div id="app"></div></body></html>';
    const sw = worker(new Response(shell, { headers: { 'content-type': 'text/html' } }));
    const response = await sw.request(origin + (path === 'sw.js' ? '/' : '/mobile/'), { document: true });
    assert.equal(await response.text(), shell);
    assert.ok(sw.calls.every(([kind]) => kind !== 'put'));
  });


  if (path === 'mobile/sw.js') {
    test('legacy mobile controller forwards React preview manifest without replacing legacy identity', async () => {
      const manifest = { id: '/mobile/react-preview', scope: '/mobile/', start_url: '/mobile/', icons: [{src:'/mobile/icon-192.png'}] };
      const sw = worker(new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json' } }));
      assert.deepEqual(await (await sw.request(origin + '/mobile/manifest.json')).json(), manifest);
      assert.ok(sw.calls.every(([kind]) => kind !== 'put'));
    });
    test('legacy mobile controller still stores the original public manifest', async () => {
      const manifest = { id: '/mobile/', scope: '/mobile/', start_url: '/mobile/', icons: [{src:'/icon.svg'}] };
      const sw = worker(new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json' } }));
      assert.deepEqual(await (await sw.request(origin + '/mobile/manifest.json')).json(), manifest);
      // The cache write is asynchronous but scheduled synchronously with waitUntil.
      assert.ok(sw.calls.filter(([kind]) => kind === 'open').length >= 2);
    });
  }

  test(`${path}: an approved public CDN resource still populates its worker cache`, async () => {
    const sw = worker();
    assert.equal(await (await sw.request('https://cdn.jsdelivr.net/fixture.js')).text(), 'public asset');
    assert.deepEqual(sw.calls.map(([kind]) => kind), ['open', 'match', 'open', 'put']);
  });
}
