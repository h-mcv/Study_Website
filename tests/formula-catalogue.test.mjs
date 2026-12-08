import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {pages,sections,entries,searchFormula,entryForPage} from '../preview/src/features/formula/formula-catalogue.ts';
test('archive catalogue preserves all original page assets and references',()=>{
 assert.equal(pages.length,86);assert.equal(sections.length,27);assert.equal(entries.length,111);
 assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 for(const p of pages)assert.ok(existsSync(new URL('../formula-book/pages/p'+String(p).padStart(3,'0')+'.jpg',import.meta.url)));
 for(const e of entries){assert.ok(pages.includes(e.page));assert.ok(sections.some(s=>s.id===e.section));}
 assert.equal(searchFormula('area of a circle')[0].entry.id,'circle-disc');
 assert.equal(searchFormula('suvat equations')[0].entry.id,'linear-motion');
 assert.equal(entryForPage(89)?.id,'table-of-nuclides');
 assert.deepEqual(searchFormula(''),[]);
});
