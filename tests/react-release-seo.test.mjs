import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseAliases,releaseCatalogue,candidateMetadata,candidateSitemap,reactReferenceHtml,reactOpenKrillionHtml } from '../scripts/react-release-seo.mjs';
import {readFile} from 'node:fs/promises';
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

test('all packaging modes share exact legacy tool aliases and the static hosted preview config stays aligned',async()=>{
 const root=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 assert.deepEqual(root.redirects,releaseAliases('lc').map(([source,destination])=>({source,destination,permanent:false})));
 for(const variant of ['lc','jc']){
  const aliases=releaseAliases(variant),catalogue=releaseCatalogue(variant),pages=new Set([...catalogue.publicRoutes.keys(),...catalogue.privateRoutes.keys()]);
  assert.equal(new Set(aliases.map(([source])=>source)).size,aliases.length);
  for(const [source,destination] of aliases){assert.ok(!pages.has(source));assert.ok(pages.has(destination.split('?')[0]));}
  assert.deepEqual(aliases.find(([source])=>source==='/practice/scientific-calculator'),['/practice/scientific-calculator','/scientific-calculator']);
  assert.deepEqual(aliases.find(([source])=>source==='/tools/translate'),['/tools/translate','/translate']);
  assert.equal(aliases.some(([source])=>source==='/practice/cao-points-calculator'),variant==='lc');
  assert.equal(aliases.some(([source,destination])=>source==='/tools/cao-eligibility-checker'&&destination==='/university-tools?tab=courses'),variant==='lc');
  assert.equal(aliases.some(([source])=>source.includes(':tool')),false);
 }
 assert.deepEqual(releaseAliases('hub'),[['/hub','/'],['/hub.html','/']]);
});
