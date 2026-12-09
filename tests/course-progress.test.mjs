import assert from 'node:assert/strict';
import test from 'node:test';
import {findCourseSpec,parserVersion} from '../preview/src/features/classes/course-catalogue.ts';
import {readCachedCourseSpec,courseCoverage} from '../preview/src/features/classes/course-progress.ts';
import {createCourseSpecReader} from '../preview/src/features/classes/course-spec-reader.ts';
const spec=findCourseSpec('Accounting');
const owner='student-one',subjectId='subject-1';
const sub=(id,dimension='recall',flashcardSuitability='flashcard')=>({id,text:'Objective '+id,dimension,flashcardSuitability});
const raw={user_id:owner,spec_id:spec.id,source_sha:spec.sha,source_path:spec.file,parser_version:parserVersion,page_count:30,analysed_pages:24,outcomes:[{id:'p1',section:'Unit 1',strand:'',officialText:'Cached source statement',page:12,kind:'learning_outcome',flashcardSuitability:'mixed',subObjectives:[sub('covered'),sub('missing'),sub('practical','practical')]}]};
const record=readCachedCourseSpec(raw,spec,owner);
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(36);}
function snapshot(){
 const card={id:'c1',front:'Question',back:'Answer',secId:'s1',subId:'s2'};
 const deck={id:'d1',subjectId,topic:'Accounting basics',sections:[{id:'s1',name:'Section',subs:[{id:'s2',name:'Subsection'}]}],cards:[card],aiQuiz:{questions:[{id:'q1',question:'Test',sourceRefs:[{deckId:'d1',cardId:'c1'}],curriculumRefs:['covered'],successfulSessionStreak:3,intervalDays:7}]}};
 const sourceSig=hash(JSON.stringify([deck.topic,card.front,card.back,'term',null,'Section','Subsection']));
 return {settings:{},subjects:[{id:subjectId,name:'Accounting'}],flashcardDecks:[deck],flashcardLearning:{curriculumCardMap:{'d1:c1':{subjectId,specId:spec.id,specSha:spec.sha,sourceSig,objectiveIds:['covered','covered'],confidence:0.9}},reviewHistory:[{questionId:'q1',curriculumRefs:['covered'],score:1}]}};
}
test('cache validates owner, version, path, page bounds and unique outcome IDs',()=>{
 assert.ok(record);assert.equal(record.analysedPages,24);
 for(const changed of [{user_id:'foreign'},{source_sha:'bad'},{source_path:'different'},{parser_version:1},{analysed_pages:31},{outcomes:[raw.outcomes[0],raw.outcomes[0]]}])assert.equal(readCachedCourseSpec({...raw,...changed},spec,owner),null);
});
test('coverage reads the legacy signature and only current explicit curriculum evidence',()=>{
 const state=snapshot(),result=courseCoverage(state,subjectId,spec,record);
 assert.equal(result.covered,1);assert.equal(result.practised,1);assert.equal(result.secure,1);assert.equal(result.eligible,2);assert.equal(result.complete,true);
 assert.deepEqual(result.groups[0].objectives.map(o=>o.status),['secure','missing','practical']);
 state.flashcardDecks[0].cards[0].back='Changed answer';
 const stale=courseCoverage(state,subjectId,spec,record);
 assert.equal(stale.checked,0);assert.equal(stale.complete,false);assert.equal(stale.secure,0);assert.deepEqual(stale.groups[0].objectives.map(o=>o.status),['unchecked','unchecked','practical']);
});
test('cache reader checks identity and cancels in-flight reads on account change',async()=>{
 let state={status:'account',accountId:owner};const listeners=new Set();
 const session={getSnapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
 let request;
 const reader=createCourseSpecReader({invoke(name,options){request={name,options};return Promise.resolve({data:{record:raw},error:null});}},session);
 assert.equal((await reader(spec)).status,'ready');assert.deepEqual(request,{name:'course-spec-cache',options:{body:{action:'get',specId:spec.id,sourceSha:spec.sha,parserVersion}}});
 let release;
 const pending=createCourseSpecReader({invoke(){return new Promise(resolve=>{release=resolve;});}},session)(spec);
 state={status:'account',accountId:'other'};for(const listener of listeners)listener();
 assert.equal((await pending).status,'cancelled');release({data:{record:raw},error:null});
 assert.equal(listeners.size,0);
 assert.equal((await reader(spec)).status,'invalid');
});
