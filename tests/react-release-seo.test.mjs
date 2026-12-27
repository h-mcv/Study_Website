import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseAliases,releaseRedirects,hubHostRedirects,searchVerification,releaseCatalogue,candidateMetadata,candidateSitemap,reactReferenceHtml,reactOpenKrillionHtml } from '../scripts/react-release-seo.mjs';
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
 assert.deepEqual(root.redirects,[...hubHostRedirects(),...releaseRedirects('lc')]);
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

test('public pages keep the titles and descriptions the original site published',()=>{
 for(const [variant,brand,cycle] of [['lc','StudyLC','Leaving Certificate'],['jc','StudyJC','Junior Cycle']]){
  const routes=releaseCatalogue(variant).publicRoutes;
  assert.equal(routes.get('/').title,brand+' | Free '+cycle+' Study Planner, Flashcards & Exam Tools');
  assert.equal(routes.get('/tools').title,brand+' Free Study Tools | Calculators, Converters & Revision');
  assert.equal(routes.get('/games').title,'Free Study Games & Revision Activities | '+brand);
  assert.equal(routes.get('/maths-helper').title,'Free AI Maths Helper for '+cycle+' | '+brand);
  assert.equal(routes.get('/quadratic-solver').title,'Free Quadratic Equation Solver | '+brand);
  assert.match(routes.get('/past-papers').description,/past papers and marking schemes to practise questions/);
  assert.equal(new Set([...routes.values()].map(route=>route.title)).size,routes.size,'titles must be unique');
  assert.equal(new Set([...routes.values()].map(route=>route.description)).size,routes.size,'descriptions must be unique');
 }
 assert.equal(releaseCatalogue('lc').publicRoutes.get('/cao-points-calculator').title,'Free CAO Points Calculator | StudyLC');
});

test('the ownership token matches the one the original sites published, for all three',async()=>{
 for(const file of ['index.html','hub.html']){
  const html=await readFile(new URL('../'+file,import.meta.url),'utf8');
  assert.equal(html.match(/<meta name="google-site-verification" content="([^"]+)"/)[1],searchVerification);
 }
 for(const script of ['build-react-release-candidate.mjs','build-react-production-package.mjs']){
  assert.match(await readFile(new URL('../scripts/'+script,import.meta.url),'utf8'),/GOOGLE_SITE_VERIFICATION\|\|searchVerification/);
 }
});

/** First match wins, as on Vercel. Covers only the pattern forms used here. */
function follow(redirects,host,path){
 for(const {source,destination,has,permanent} of redirects){
  if(has&&!new RegExp('^'+has[0].value+'$').test(host))continue;
  const names=[],pattern=source.replace(/:(\w+)(?:\(([^)]*)\))?/g,(_match,name,choices)=>{names.push(name);return '('+(choices??'[^/]+')+')';});
  const found=path.match(new RegExp('^'+pattern+'$'));
  if(!found)continue;
  const to=names.reduce((text,name,index)=>text.replace(':'+name,found[index+1]),destination);
  const url=new URL(to,'https://'+host);
  return {host:url.hostname,path:url.pathname,search:url.search,permanent};
 }
 return null;
}

test('moved pages answer with a permanent redirect to a page that exists',async()=>{
 const {redirects}=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 const lc=releaseCatalogue('lc'),pages=new Set([...lc.publicRoutes.keys(),...lc.privateRoutes.keys()]);
 /** Follow to the final address, as a crawler would. */
 const resolve=(host,path)=>{
  let at={host,path},hops=0,step;
  while((step=follow(redirects,at.host,at.path))){assert.ok(++hops<3,'redirect chain from '+host+path);assert.ok(step.permanent,host+path);at=step;}
  return {...at,hops};
 };
 // Every address in the sitemap first published for speedystudy.vercel.app.
 const published=[...(await readFile(new URL('../sitemap.xml',import.meta.url),'utf8')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>new URL(match[1]));
 assert.ok(published.length>25);
 for(const {hostname,pathname} of published){
  if(pathname==='/')continue;
  const end=resolve(hostname,pathname);
  if(lc.publicRoutes.has(pathname))assert.deepEqual([end.host,end.path],['studylc.vercel.app',pathname]);
  else assert.deepEqual([end.host,end.path],['speedystudy.vercel.app','/'],pathname);
 }
 for(const [source] of releaseAliases('lc')){
  if(source.endsWith('/cao-eligibility-checker'))continue;
  for(const host of ['studylc.vercel.app','speedystudy.vercel.app']){
   const end=resolve(host,source);
   assert.equal(end.host,'studylc.vercel.app',host+source);
   assert.ok(pages.has(end.path),host+source+' ends at missing '+end.path);
  }
 }
 // Chooser redirects never apply to the two study sites, or to installed-app paths.
 for(const path of ['/tools','/past-papers','/tasks','/scientific-calculator'])assert.equal(follow(redirects,'studylc.vercel.app',path),null);
 for(const path of ['/','/mobile/','/sw.js','/mobile/sw.js','/robots.txt','/sitemap.xml'])assert.equal(follow(redirects,'speedystudy.vercel.app',path),null);
 assert.equal(follow(redirects,'studylc.vercel.app','/tools/cao-eligibility-checker').permanent,false);
});
