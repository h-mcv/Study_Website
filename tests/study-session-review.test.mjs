import test from 'node:test';
import assert from 'node:assert/strict';
import {readSessionReviewAnswers,sessionReviewSummary,finalSessionActivities} from '../preview/src/features/learning/session-review.ts';
import {createStudyMode,advanceStudyMode} from '../preview/src/features/planner/study-mode.ts';

test('summary counts only answers from current guided review IDs and marked attempts from the same session',()=>{
 const record=(id,sessionId,score,correct)=>({id,sessionId,score,correct});
 const answers=readSessionReviewAnswers({settings:{},flashcardLearning:{reviewHistory:[record('a','r1',1,true),record('b','r1',.25,false),record('c','other',1,true),record('duplicate','r1',1,true),record('duplicate','r1',1,true),record('invalid','r1',2,true)]}});
 const session=createStudyMode('s',0,30,[],false,true);
 const data={sessionReviewAnswers:answers,studyMaterials:{attempts:[{sessionId:'s',feedback:{earned:3,max:5}},{sessionId:'s',feedback:{earned:4,max:5},disputed:true},{sessionId:'another',feedback:{earned:9,max:10}}]},tasks:[{id:'confirmed',type:'homework',done:false,title:'Homework'},{id:'already',type:'project',done:true,title:'Project'},{id:'unrelated',type:'homework',done:false,title:'Other'}],reviewTopics:[{id:'t',label:'Algebra'},{id:'other',label:'Motion'}]};
 const summary=sessionReviewSummary(data,session,[{title:'Smart Test',outcome:'finished',reviewId:'r1'}],['confirmed','already','removed'],['t','removed']);
 assert.equal(summary.answers,2);assert.equal(summary.correct,1);assert.equal(summary.materialAttempts,1);assert.equal(summary.earned,3);assert.equal(summary.maximum,5);
 assert.deepEqual(summary.taskIds,['confirmed']);assert.equal(summary.tasks.length,2);assert.deepEqual(summary.topicIds,['t']);
});
test('ending during a task records unfinished work without claiming it was completed or doubling time',()=>{
 const active={id:'a',kind:'flashcard-review',subjectId:'m',title:'Algebra',minutes:15};
 const session=advanceStudyMode(createStudyMode('s',0,30,[],false,true),'finish',120000);
 const result=finalSessionActivities([],session,active,'r1',[]);
 assert.equal(result[0].interrupted,true);assert.equal(result[0].measurement.outcome,'skipped');assert.equal(result[0].measurement.observedMs,120000);assert.equal(result[0].measurement.timingLimited,true);
 assert.equal(session.completedTasks,0);assert.equal(finalSessionActivities(result,session,active,'r1',[]).length,1);assert.equal(finalSessionActivities([],session,active,'r1',['a']).length,0);
});
