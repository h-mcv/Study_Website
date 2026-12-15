import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {surfaceInventory,renderSurfaceInventory} from '../scripts/react-surface-matrix.mjs';
import {releaseAliases} from '../scripts/react-release-seo.mjs';
import {previewTools,previewToolPath,toolAvailable} from '../preview/src/tools.ts';
import {workspaceRoutes} from '../preview/src/workspace-routes.ts';
test('every release tool and workspace has explicit current brand, PWA and access applicability',()=>{
 const rows=surfaceInventory(),byPath=new Map(rows.map(r=>[r.path,r]));
 assert.equal(rows.length,byPath.size);
 for(const [tool] of Object.entries(previewTools)){
  const r=byPath.get(previewToolPath(tool));
  if(!toolAvailable(tool,'lc')&&!toolAvailable(tool,'jc')){
   assert.equal(r,undefined,tool);
   assert.equal(tool,'cao-eligibility-checker','Document any intentionally retired tool explicitly.');
   assert.deepEqual(releaseAliases('lc').find(([source])=>source===previewToolPath(tool)),[previewToolPath(tool),'/university-tools?tab=courses']);
   continue;
  }
  assert.ok(r,tool);
  assert.equal(r.lcWeb,toolAvailable(tool,'lc'));assert.equal(r.jcWeb,toolAvailable(tool,'jc'));
  assert.equal(r.lcPwa,false);assert.equal(r.jcPwa,false);
 }
 for(const slug of Object.keys(workspaceRoutes))assert.ok(byPath.has('/'+slug),slug);
 assert.equal(byPath.get('/maths-helper').guest,'Entry; authorised AI');
 assert.equal(byPath.get('/chat-rooms').guest,'Entry; account membership');
 assert.equal(byPath.get('/mobile/').lcPwa,true);
 assert.equal(byPath.get('/mobile/').jcPwa,true);
 assert.equal(byPath.get('/mobile/').lcIndex,false);
 assert.equal(byPath.get('/mobile/').jcIndex,false);
 assert.ok(rows.every(r=>r.guest&&r.signedIn&&r.mobileBrowser));
 assert.ok(renderSurfaceInventory().includes('LC PWA'));
});
test('all concrete legacy HTML routes remain represented, apart from documented aliases',()=>{
 const aliases=new Set(['/index.html','/mobile/index.html','/practice','/practice/:tool','/exam-timetable','/marks-needed-calculator','/exam-question-finder','/oral-practice','/listening-practice','/mock-paper-builder','/tools/:tool']);
 for(const [source] of [...releaseAliases('lc'),...releaseAliases('jc')])aliases.add(source);
 const baseline=readFileSync(new URL('../docs/migration/route-inventory.md',import.meta.url),'utf8');
 const paths=[...baseline.matchAll(/^\| `([^\n`]+)` \|/gm)].map(m=>m[1]);
 assert.ok(paths.length>60);
 const rows=new Set(surfaceInventory().map(r=>r.path));
 for(const path of paths)assert.ok(rows.has(path)||aliases.has(path),path);
});
