import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseCatalogue,candidateMetadata,candidateSitemap,reactReferenceHtml,reactOpenKrillionHtml } from '../scripts/react-release-seo.mjs';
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
  assert.ok(catalogue.publicRoutes.has('/exam-prep'));
  assert.match(candidateMetadata(input,'/exam-prep',catalogue),/<h1>Exam preparation<\/h1>/);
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

test('all existing reference URLs retain their original crawlable content and mount React',()=>{
 const shell=input.replace('</head>','<script type="module" crossorigin src="/assets/index.js"></script></head>');
 for(const variant of ['lc','jc']){
  const catalogue=releaseCatalogue(variant);
  for(const reference of referencePages(variant,catalogue.brand,catalogue.origin)){
   const html=reactReferenceHtml(shell,reference);
   assert.match(html,/data-reference="true"/);
   assert.match(html,/src="\/assets\/index.js"/);
   assert.match(html,/noindex, nofollow/);
   assert.ok(html.includes('href="'+catalogue.origin+reference.path+'"'));
   assert.match(html,/<div id="app"><main/);
   assert.match(html,/<h1>/);
  }
 }
 assert.throws(()=>reactReferenceHtml(input,referencePages('lc','StudyLC','https://studylc.vercel.app')[0]));
});

test('native standalone game retains a canonical noindex React entry',()=>{
 const shell=input.replace('</head>','<script type="module" crossorigin src="/assets/index.js"></script></head>');
 for(const variant of ['lc','jc']){
  const catalogue=releaseCatalogue(variant);
  const html=reactOpenKrillionHtml(shell,catalogue);
  assert.match(html,/data-game="openkrillion"/);
  assert.match(html,/<h1>OpenKrillion<\/h1>/);
  assert.ok(html.includes('href="'+catalogue.origin+'/openkrillion/"'));
  assert.match(html,/noindex, nofollow/);
  assert.match(html,/src="\/assets\/index.js"/);
 }
});
