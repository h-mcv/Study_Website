import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseRouteInventory,vercelOutputConfig} from '../scripts/react-vercel-output.mjs';
const compiled=variant=>[...releaseRouteInventory(variant).keys()].map(route=>route==='/'?'index.html':route.endsWith('/')?route.slice(1)+'index.html':route.slice(1)+'.html');
const match=(config,route)=>config.routes.find(row=>row.src&&new RegExp(row.src).test(route)&&!row.continue);
test('release output maps exact HTML entries and preserves legacy redirects without a fallback to index',()=>{
 for(const variant of ['lc','jc','hub']){
  const files=compiled(variant),config=vercelOutputConfig(variant,files);
  assert.equal(config.version,3);
  assert.equal(match(config,'/').dest,'/index.html');
  assert.equal(match(config,'/index.html').headers.Location,'/');
  assert.equal(match(config,'/index.html').status,308);
  assert.equal(match(config,'/unknown-path'),undefined);
  assert.equal(config.routes.some(route=>route.src==='^/.*$'),false);
  assert.equal(config.routes.filter(route=>route.dest).length,files.length);
  for(const [route,isPublic] of releaseRouteInventory(variant)){
   const row=match(config,route);
   assert.ok(row.dest);assert.equal(row.headers?.['X-Robots-Tag'],isPublic?undefined:'noindex, nofollow');
  }
  if(variant==='hub'){assert.equal(match(config,'/hub.html').headers.Location,'/');assert.equal(match(config,'/mobile/'),undefined);continue;}
  assert.equal(match(config,'/mobile').headers.Location,'/mobile/');
  assert.equal(match(config,'/mobile/index.html').headers.Location,'/mobile/');
  assert.equal(match(config,'/practice/graph-plotter').headers.Location,'/tools/graph-plotter');
  assert.equal(match(config,'/practice/scientific-calculator').headers.Location,'/scientific-calculator');
  assert.equal(match(config,'/tools/scientific-calculator').headers.Location,'/scientific-calculator');
  assert.equal(match(config,'/practice/translate').headers.Location,'/translate');
  assert.equal(match(config,'/tools/translate').headers.Location,'/translate');
  assert.equal(match(config,'/practice/cao-points-calculator')?.headers.Location,variant==='lc'?'/cao-points-calculator':undefined);
  assert.equal(match(config,'/tools/cao-points-calculator')?.headers.Location,variant==='lc'?'/cao-points-calculator':undefined);
  assert.equal(match(config,'/practice/unknown-tool'),undefined);
  assert.equal(match(config,'/exam-timetable').headers.Location,'/tests-and-exams?section=exams');
  assert.equal(match(config,'/mock-paper-builder').headers.Location,'/past-papers?section=mock');
  assert.equal(config.routes.filter(row=>row.headers?.['Cache-Control']==='no-cache').length,2);
  assert.equal(!!match(config,'/cao-planner'),variant==='lc');
  assert.equal(!!match(config,'/marks-needed-calculator'),variant==='lc');
 }
});
test('release output rejects missing, extra, duplicate or wrong-cycle files',()=>{
 const files=compiled('lc');
 assert.throws(()=>vercelOutputConfig('lc',files.slice(1)),/Missing/);
 assert.throws(()=>vercelOutputConfig('lc',[...files,'unreviewed.html']),/Unexpected/);
 assert.throws(()=>vercelOutputConfig('lc',[...files,files[0]]),/duplicate/);
 assert.throws(()=>vercelOutputConfig('jc',files),/Unexpected/);
 const synthetic=vercelOutputConfig('lc',files,true);
 assert.equal(synthetic.routes[0].headers['X-Robots-Tag'],'noindex, nofollow');
 assert.equal(synthetic.routes[0].continue,true);
});
