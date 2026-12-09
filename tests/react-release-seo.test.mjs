import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseCatalogue,candidateMetadata,candidateSitemap } from '../scripts/react-release-seo.mjs';
import { referencePages } from '../study-prep/pages.js';
const input='<html><head><title>Preview</title><meta name="robots" content="noindex, nofollow"></head><body><div id="app"></div></body></html>';
test('release metadata has one route-specific canonical, correct brand, public crawlable content and noindex safety',()=>{
 for(const variant of ['lc','jc']){
  const catalogue=releaseCatalogue(variant);
  const page=candidateMetadata(input,'/scientific-calculator',catalogue);
  assert.match(page,/Free Online Scientific Calculator/);
  assert.ok(page.includes('href="'+catalogue.origin+'/scientific-calculator"'));
  assert.equal((page.match(/rel="canonical"/g)||[]).length,1);
  assert.match(page,/<h1>Scientific calculator<\/h1>/);
  assert.match(page,/noindex, nofollow/);
  const home=candidateMetadata(input,'/',catalogue,'fixture-verification');
  assert.match(home,/"@type":"WebSite"/);
  assert.match(home,/fixture-verification/);
  assert.ok(home.includes('href="/scientific-calculator"'));
  assert.equal(catalogue.publicRoutes.has('/cao-points-calculator'),variant==='lc');
  const privatePage=candidateMetadata(input,'/flashcards',catalogue);
  assert.ok(privatePage.includes('noindex, nofollow'));
  assert.ok(!privatePage.includes('<h1>'));
  const sitemap=candidateSitemap(catalogue,referencePages(variant,catalogue.brand,catalogue.origin));
  assert.ok(sitemap.includes(catalogue.origin+'/scientific-calculator'));
  assert.ok(!sitemap.includes('/flashcards'));
  assert.ok(!sitemap.includes('/mobile/'));
  assert.ok(!sitemap.includes('/account-preview'));
  assert.equal(sitemap.includes('/leaving-cert/'),variant==='lc');
  assert.equal(sitemap.includes('/junior-cycle/'),variant==='jc');
 }
 assert.throws(()=>releaseCatalogue('hub'));
 assert.throws(()=>candidateMetadata(input.replace('noindex, nofollow','index, follow'),'/',releaseCatalogue('lc')));
});

test('all seven former static reference pages now have React-rendered initial content and matching routes',()=>{for(const variant of ['lc','jc']){const catalogue=releaseCatalogue(variant);assert.equal(catalogue.referenceRoutes.size,variant==='lc'?5:2);for(const [route,page] of catalogue.referenceRoutes){const html=candidateMetadata(input,route,catalogue);assert.ok(html.includes('aria-label="Study reference"'));assert.ok(html.includes(page.label));assert.ok(html.includes(catalogue.origin+route));assert.match(html,/noindex, nofollow/);}}});
