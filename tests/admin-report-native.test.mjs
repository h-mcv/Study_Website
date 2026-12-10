import test from 'node:test';
import assert from 'node:assert/strict';
import {adminUsersCsv,adminCsvColumns,adminMetric} from '../preview/src/data/admin-report.ts';
test('admin CSV uses reviewed user rows, legacy columns, escaped quotes and formula-safe cells',()=>{
 const csv=adminUsersCsv([{id:'one',email:'=formula()',createdAt:'date',metrics:{sessionCount:4,avgResultPct:72.4,taskCount:2},secret:'not-exported'},{id:'two',email:'quote,"test"',metrics:{sessionCount:-1}}]);
 assert.ok(csv.startsWith(adminCsvColumns.join(',')+'\r\n'));
 assert.ok(csv.includes('"\'=formula()"'));
 assert.ok(csv.includes('"quote,""test"""'));
 assert.ok(csv.includes('"-1"'));
 assert.ok(!csv.includes('not-exported'));
 assert.equal(adminUsersCsv([{email:'missing id'}]),null);
 assert.equal(adminMetric(null),'—');
 assert.equal(adminMetric(0),'0');
});
