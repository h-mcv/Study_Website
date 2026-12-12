import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildProductionCompatibilitySql,compatibilityParts} from '../scripts/build-production-compatibility-sql.mjs';
test('review-only compatibility package is deterministic, atomic, source-pinned and uses production variants',async()=>{
 const sql=await buildProductionCompatibilitySql();assert.equal(sql,await buildProductionCompatibilitySql());
 assert.equal((sql.match(/^begin;$/gim)??[]).length,1);assert.equal((sql.match(/^commit;$/gim)??[]).length,1);
 assert.match(sql,/commit;\n$/);assert.match(sql,/lock_timeout = '5s'/);
 let previous=-1;
 for(const [file] of compatibilityParts){
  const source=await readFile(new URL('../'+file,import.meta.url),'utf8');
  const marker='-- '+file+' SHA256 '+createHash('sha256').update(source).digest('hex');
  const index=sql.indexOf(marker);assert.ok(index>previous,file);previous=index;
 }
 assert.equal(compatibilityParts.some(([p])=>/0029_verified_game_scores|0030_community_reports|0014_exam_paper_answers/.test(p)),false);
 assert.match(sql,/Missing admin patch RPC/);assert.match(sql,/Existing verified writer is missing/);
 assert.match(sql,/Legacy score compatibility was lost/);assert.match(sql,/Excess browser maintenance privileges remain/);
});
