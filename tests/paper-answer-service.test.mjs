import test from 'node:test';
import assert from 'node:assert/strict';
import {createPaperAnswerService} from '../preview/src/data/paper-answer-service.ts';
import {createPaperDraft,appendPaperAnswer} from '../preview/src/features/papers/paper-workspace.ts';
const paper={id:'lc/maths/2026/paper.pdf',cycle:'lc',kind:'paper'};
const owner='fixture-a',revision='2026-01-01T10:00:00.123456Z';
const draft=appendPaperAnswer(createPaperDraft(2,1),'pdf-1','text',2);
function fixture(){
 let state={status:'account',accountId:owner},row={user_id:owner,exam_file:paper.id,updated_at:revision,answers:draft.data};
 const requests=[];
 const client={from(table){
  assert.equal(table,'exam_paper_answers');
  const op={filters:[]};
  const query={eq(column,value){op.filters.push([column,value]);return query;},select(){return query;},async maybeSingle(){
   requests.push(structuredClone(op));
   if(op.kind==='insert'){if(row)return {data:null,error:{code:'23505'}};row=op.payload;}
   if(op.kind==='update'){if(!row||!op.filters.every(([k,v])=>row[k]===v))return {data:null,error:null};row={...row,...op.payload};}
   return {data:row,error:null};
  }};
  return {select(){op.kind='read';return query;},insert(payload){op.kind='insert';op.payload=payload;return query;},update(payload){op.kind='update';op.payload=payload;return query;}};
 }};
 return {service:createPaperAnswerService(client,{getSnapshot:()=>state}),requests,replace:next=>row=next,switch:()=>state={status:'account',accountId:'fixture-b'},row:()=>row};
}
test('saved paper answers use exact owner, paper and prior revision and preserve legacy fields',async()=>{
 const f=fixture(),{baseline}=await f.service.read(paper);
 assert.equal(baseline.status,'ready');
 const next={...baseline.draft,data:{...baseline.draft.data,unknown:{retain:true}}};
 assert.equal((await f.service.save(paper,{...baseline},next)).status,'unavailable');
 const saved=await f.service.save(paper,baseline,next,Date.parse(revision));
 assert.equal(saved.status,'saved');
 assert.deepEqual(f.requests[1].filters,[['user_id',owner],['exam_file',paper.id],['updated_at',revision]]);
 assert.deepEqual(f.row().answers.unknown,{retain:true});
 assert.equal((await f.service.save(paper,baseline,next)).status,'unavailable');
 f.switch();assert.equal((await f.service.save(paper,saved.baseline,next)).status,'unavailable');
});
test('concurrent changes and insert collisions do not overwrite existing answers',async()=>{
 const f=fixture(),{baseline}=await f.service.read(paper);
 f.replace({...f.row(),updated_at:'2026-01-02T00:00:00Z'});
 assert.equal((await f.service.save(paper,baseline,draft)).status,'conflict');
 f.replace(null);const empty=(await f.service.read(paper)).baseline;
 f.replace({user_id:owner,exam_file:paper.id,updated_at:revision,answers:draft.data});
 assert.equal((await f.service.save(paper,empty,draft)).status,'conflict');
 f.replace(null);const clean=(await f.service.read(paper)).baseline;
 assert.equal((await f.service.save(paper,clean,draft)).status,'saved');
 assert.equal(f.row().user_id,owner);
});
test('foreign or malformed rows are not exposed',async()=>{
 const f=fixture();
 f.replace({...f.row(),user_id:'other'});
 assert.equal((await f.service.read(paper)).status,'unavailable');
 f.replace({...f.row(),user_id:owner,answers:{}});
 assert.equal((await f.service.read(paper)).status,'unavailable');
 assert.equal((await f.service.read({...paper,kind:'scheme'})).status,'unavailable');
});
