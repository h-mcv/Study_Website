import test from 'node:test';
import assert from 'node:assert/strict';
import {findCourseSpec,courseSpecs} from '../preview/src/features/insights/course-spec-catalogue.ts';
import {readSpecRecord,specProgress,cardSpecSignature} from '../preview/src/features/insights/course-spec-model.ts';
const spec=findCourseSpec('Higher Level Maths');
const parent={id:'p',section:'Algebra',strand:'Maths',officialText:'Solve equations',page:12,kind:'learning_outcome',flashcardSuitability:'flashcard',subObjectives:[{id:'x',text:'Solve linear equations',dimension:'application',flashcardSuitability:'flashcard'},{id:'y',text:'Solve quadratic equations',dimension:'application',flashcardSuitability:'flashcard'}]};
const raw={user_id:'owner',spec_id:spec.id,source_sha:spec.sha,source_path:spec.file,parser_version:2,page_count:30,analysed_pages:20,outcomes:[parent]};
test('cache validates owner, version, source and objective IDs',()=>{
 assert.ok(courseSpecs.length>=40);assert.equal(spec.id,'lc-mathematics');
 assert.ok(readSpecRecord(raw,spec,'owner'));assert.equal(readSpecRecord(raw,spec,'other'),null);
 assert.equal(readSpecRecord({...raw,source_sha:'wrong'},spec,'owner'),null);
 assert.equal(readSpecRecord({...raw,outcomes:[parent,parent]},spec,'owner'),null);
});
test('coverage only uses current mapped card fingerprints and distinguishes missing from unchecked',()=>{
 const card={id:'c',front:'Solve x',back:'x=2'},deck={id:'d',subjectId:'m',topic:'Algebra',cards:[card]};
 const map={subjectId:'m',specId:spec.id,specSha:spec.sha,sourceSig:cardSpecSignature(deck,card),objectiveIds:['x']};
 const snapshot={settings:{},flashcardDecks:[deck],flashcardLearning:{curriculumCardMap:{'d:c':map}}};
 const record=readSpecRecord(raw,spec,'owner');
 let progress=specProgress(snapshot,'m',record);assert.equal(progress.complete,true);assert.equal(progress.groups[0].objectives[0].status,'untested');assert.equal(progress.groups[0].objectives[1].status,'missing');
 progress=specProgress({...snapshot,flashcardDecks:[{...deck,cards:[{...card,back:'Changed'}]}]},'m',record);
 assert.equal(progress.complete,false);assert.equal(progress.groups[0].objectives[0].status,'unchecked');
});

import {gitBlobSha,decodeSpecChunk,mergeSpecOutcomes,splitSpecPages} from '../preview/src/features/insights/course-spec-import.ts';
test('spec extraction verifies quotations against exact pages and preserves stable original IDs',async()=>{
 assert.equal(await gitBlobSha(new TextEncoder().encode('hello\n')),'ce013625030ba8dba906f756967f9e9ca394464a');
 const pages=[{page:12,text:'Students should Solve equations in a variety of contexts.'}];
 const raw={outcomes:[{...parent,subObjectives:parent.subObjectives.map(({id,...s})=>s)},{...parent,officialText:'Invented outcome'}]};
 const result=decodeSpecChunk(raw,pages,spec);assert.equal(result.outcomes.length,1);assert.equal(result.rejected,1);
 assert.equal(mergeSpecOutcomes(spec,[...result.outcomes,...result.outcomes],30,1).outcomes.length,1);
 assert.equal(splitSpecPages([{page:1,text:'a'.repeat(8000)},{page:2,text:'b'.repeat(8000)}]).length,2);
});
