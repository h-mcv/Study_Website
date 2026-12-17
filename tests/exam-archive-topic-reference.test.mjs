import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildTopicReference} from "../exam-archive/index/topic-reference.mjs";
const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
const progress=read("exam-archive/index/progress.json");
const records=progress.completed.map(entry=>({entry,doc:read(entry.indexFile)}));
test("reference reconciles manual progress, never approves candidates",()=>{
 const r=buildTopicReference(records);
 assert.equal(r.summary.papers,progress.completedTopicPapers);
 assert.equal(r.summary.rows,progress.totalIndexedEntries);
 assert.equal(r.summary.contentRecorded,progress.completedContentEntries);
 assert.equal(r.summary.schemePairedPapers,progress.completedTopicAndScalePapers);
 assert.equal(new Set(r.rows.map(x=>x.id)).size,r.rows.length);
 assert.ok(r.rows.every(x=>x.topics.length&&x.paperPages.length&&!x.automaticMarkingReady&&!x.publicationApproved&&!Object.hasOwn(x,"content")&&!Object.hasOwn(x,"max")));
 assert.ok(r.topics.every(t=>t.ids.every(id=>r.rows.some(x=>x.id===id&&x.subject===t.subject&&x.cycle===t.cycle&&x.topics.includes(t.topic)))));
});
test("duplicate keys, missing topics and altered source hash are flagged",()=>{
 const r=structuredClone(records[0]);r.doc.questions.push(r.doc.questions[0]);r.doc.questions[1].topics=[];r.doc.questions[2].content.question.sourceSha256="0".repeat(64);
 const out=buildTopicReference([r]);for(const code of ["duplicate-question-key","missing-topics","content-package-incomplete-or-source-mismatch"])assert.ok(out.issues.some(x=>x.code===code),code);
 assert.equal(buildTopicReference([{...r,entry:{...r.entry,sourceSha256:"0".repeat(64)}}]).rows.length,0);
 assert.equal(buildTopicReference([records[0],records[0]]).summary.papers,1);
});
