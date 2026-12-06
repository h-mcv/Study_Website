import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('legacy builds preserve public entry points and exclude workspace files', t => {
  const checkout = fs.mkdtempSync(path.join(os.tmpdir(), 'study-site-test-'));
  t.after(() => fs.rmSync(checkout, { recursive: true, force: true }));

  for (const name of [
    'config', 'course-spec-feature.css', 'course-spec-feature.js.gz.b64', 'favicon.png', 'favicon.svg',
    'formula-book', 'garmin', 'hub.html', 'icon.svg', 'index.html', 'manifest.json', 'mobile',
    'openkrillion', 'package.json', 'sprite-files', 'study-prep', 'sw.js'
  ]) {
    fs.cpSync(path.join(root, name), path.join(checkout, name), { recursive: true });
  }
  fs.mkdirSync(path.join(checkout, 'scripts'));
  fs.copyFileSync(path.join(root, 'scripts/build-site.mjs'), path.join(checkout, 'scripts/build-site.mjs'));

  for (const name of ['docs/roadmap', 'supabase', 'exam-archive', 'preview']) {
    fs.mkdirSync(path.join(checkout, name), { recursive: true });
  }
  const excludedFiles = [
    '.env', 'AGENTS.md', 'docs/roadmap/master-spec.md', 'supabase/config.toml',
    'mobile/.env', 'preview/index.html', 'mobile/local-link.txt'
  ];
  for (const name of excludedFiles.slice(0, -1)) {
    fs.writeFileSync(path.join(checkout, name), 'synthetic private file');
  }
  fs.symlinkSync('../.env', path.join(checkout, 'mobile/local-link.txt'));
  fs.writeFileSync(path.join(checkout, 'exam-archive/index.json'), '{}');

  const dist = path.join(checkout, 'dist');
  const read = name => fs.readFileSync(path.join(dist, name), 'utf8');
  for (const [variant, brand, origin] of [
    ['lc', 'StudyLC', 'https://studylc.vercel.app'],
    ['jc', 'StudyJC', 'https://studyjc.vercel.app'],
    ['hub', 'SpeedyStudy', 'https://speedystudy.vercel.app']
  ]) {
    execFileSync(process.execPath, ['scripts/build-site.mjs'], {
      cwd: checkout,
      env: { ...process.env, SITE_VARIANT: variant, GOOGLE_SITE_VERIFICATION: 'synthetic-verification' }
    });

    for (const name of [...excludedFiles, 'config/site-variants.json', 'scripts/build-site.mjs', 'package.json']) {
      assert.equal(fs.lstatSync(path.join(dist, name), { throwIfNoEntry: false }), undefined,
        `${variant} published ${name}`);
    }

    assert.match(read('index.html'), new RegExp(`<title>${brand}`));
    assert.ok(read('index.html').includes(`<link rel="canonical" href="${origin}/">`));
    assert.ok(read('robots.txt').includes(`Sitemap: ${origin}/sitemap.xml`));
    const sitemap = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
    assert.ok(sitemap.includes(`${origin}/`));
    assert.ok(sitemap.every(url => new URL(url).origin === origin));
    assert.equal(read('exam-archive/index.json'), '{}');

    if (variant === 'hub') {
      assert.ok(read('index.html').includes('https://studylc.vercel.app'));
      assert.ok(read('index.html').includes('https://studyjc.vercel.app'));
      continue;
    }

    assert.ok(read('index.html').includes('content="synthetic-verification"'));
    assert.ok(sitemap.includes(`${origin}/scientific-calculator`));
    assert.equal(sitemap.includes(`${origin}/cao-points-calculator`), variant === 'lc');
    assert.ok(!sitemap.includes(`${origin}/flashcards`));
    const manifest = JSON.parse(read('mobile/manifest.json'));
    assert.equal(manifest.name, brand);
    assert.equal(manifest.id, '/mobile/');
    assert.equal(manifest.scope, '/mobile/');
    assert.equal(manifest.start_url, '/mobile/');
    assert.ok(read('mobile/index.html').includes('rel="manifest"'));
    assert.ok(read('mobile/sw.js').includes('simple-study-mobile-'));
    assert.ok(read('sw.js').includes('simple-study-v'));
    assert.ok(fs.existsSync(path.join(dist, 'icon.svg')));
    assert.ok(fs.existsSync(path.join(dist, 'openkrillion/index.html')));
  }
});
