import assert from 'node:assert/strict';
import test from 'node:test';
import {reviewedDifficultyPreferences} from '../preview/src/features/learning/reviewed-difficulty.ts';
import {decodeReviewedDifficulty,readStudyMaterials,applyMaterialCommand} from '../preview/src/features/learning/study-materials.ts';
import {readClassCoverage} from '../preview/src/features/learning/class-coverage.ts';
import {applyPlannerCommand} from '../preview/src/features/planner/planner-commands.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
import {studyActivityCandidates,chooseStudyActivity} from '../preview/src/features/learning/study-activities.ts';
const at=Date.UTC(2026,11,1,12),DAY=86400000,today='2026-12-10';
const difficulty=level=>({version:1,family:'synthetic-method',level});
const q=(id,level,patch={})=>({id,materialId:'m',prompt:'Synthetic prompt '+id,sectionIds:['alpha'],reviewedAt:at,maxMarks:10,reviewedDifficulty:difficulty(level),...patch});
const tasks=[q('a',1),q('b',1),q('c',2),q('d',2),q('e',3)];
const materials=[{id:'m',subjectId:'s'},{id:'other',subjectId:'another'}];
const attempt=(qid,offset,earned=9,patch={})=>({id:qid+'-'+offset,questionId:qid,sessionId:'session-'+offset,at:at+offset*DAY,assistance:'none',firstInSession:true,marking:'estimated-ai',scopeKey:'["alpha"]',feedback:{earned,max:10},...patch});
const preferences=(rows=[],questions=tasks,date=today)=>reviewedDifficultyPreferences(questions,materials,rows,date);
const preferred=(rows=[],questions=tasks)=>[...preferences(rows,questions).keys()];
test('reviewed difficulty is opt-in, advances one tier on distinct spaced successes, and steps down after weakness',()=>{
 assert.deepEqual(decodeReviewedDifficulty(difficulty(1)),difficulty(1));
 for(const invalid of [{...difficulty(1),level:4},{...difficulty(1),family:'bad family'},{...difficulty(1),version:2}])assert.equal(decodeReviewedDifficulty(invalid),null);
 assert.deepEqual(preferred(),['a','b']);
 assert.equal(preferences().get('a').reason,'entry');
 assert.deepEqual(preferred([attempt('a',1)]),['a','b']);
 assert.deepEqual(preferred([attempt('a',1),attempt('a',3)]),['a','b']);
 const strong=[attempt('a',1),attempt('b',3)];
 assert.deepEqual(preferred(strong),['c','d']);
 assert.equal(preferences(strong).get('c').reason,'step-up');
 const harder=[...strong,attempt('c',5),attempt('d',7)];
 assert.deepEqual(preferred(harder),['e']);
 const weak=[...harder,attempt('e',9,4)];
 assert.deepEqual(preferred(weak),['c','d']);
 assert.equal(preferences(weak).get('c').reason,'step-down');
 assert.deepEqual(preferred(strong,[tasks[0],tasks[1],tasks[4]]),['a','b']);
});
test('recent exposure, scope and modality guards prevent unsupported difficulty promotion',()=>{
 const strong=[attempt('a',1),attempt('b',3)];
 for(const rows of [
 [attempt('a',1),attempt('b',1.001)],
 [attempt('a',1),attempt('b',3,10,{disputed:true})],
 [attempt('a',1),attempt('b',3,10,{assistance:'cue'})],
 [attempt('a',1),attempt('b',3,10,{scopeKey:'["other"]'})],
 [attempt('a',1),attempt('a',2,0,{assistance:'cue'}),attempt('b',3)],
 [...strong,attempt('b',3.001,0)],
 [...strong,attempt('b',4,10,{assistance:'cue'})]
 ])assert.deepEqual(preferred(rows),['a','b']);
 assert.deepEqual(preferred(strong,tasks.map(x=>x.id==='b'?{...x,prompt:tasks[0].prompt}:x)),['a','b']);
 assert.equal(preferences(strong,tasks,'2027-02-01').get('a').reason,'entry');
 const scope=tasks.map(x=>x.id==='b'?{...x,sectionIds:['other']}:x);
 assert.equal(preferences(strong,scope).has('c'),false);
 const other=tasks.map(x=>x.id==='b'?{...x,materialId:'other'}:x);
 assert.equal(preferences(strong,other).has('c'),false);
 const modality=tasks.map(x=>x.id==='b'?{...x,objectiveTask:{kind:'matching'}}:x);
 assert.equal(preferences(strong,modality).has('c'),false);
 const none=tasks.map(x=>({...x,reviewedDifficulty:undefined}));
 assert.equal(preferences(strong,none).size,0);
});
test('reviewed difficulty is stored with current scope and enters real activity selection without overriding urgency',()=>{
 let s={settings:{},subjects:[{id:'p',name:'Maths',active:true}]};
 function write(command){const r=applyPlannerCommand(s,command,today);assert.ok(r.snapshot,r.error);s=r.snapshot;}
 write({kind:'add-learning-chapter',subjectId:'p',book:'Synthetic',edition:'',title:'Synthetic chapter',sections:['Skill','Another']});
 const chapter=readClassCoverage(s).chapters[0],section=chapter.sections[0].id;
 write({kind:'set-learning-section',chapterId:chapter.id,sectionId:section,status:'covered'});
 const m=applyMaterialCommand(s,{kind:'add-study-material',subjectId:'p',title:'Synthetic material',materialKind:'worksheet',edition:'',authorised:true},at);assert.ok(m.snapshot,m.error);s=m.snapshot;
 const material=readStudyMaterials(s).materials[0];
 function add(name,level){
  const cmd={kind:'add-material-question',materialId:material.id,reference:name,prompt:'Synthetic '+name,solution:'Reviewed guidance',sectionIds:[section],minutes:15,maxMarks:10,teacherMarks:null,losses:[],reviewed:true,reviewedDifficulty:difficulty(level)};
  assert.ok(applyMaterialCommand(s,{...cmd,reviewedDifficulty:difficulty(4)},at).error);
  const r=applyMaterialCommand(s,cmd,at);assert.ok(r.snapshot,r.error);s=r.snapshot;return readStudyMaterials(s).questions.at(-1);
 }
 const a=add('A',1),b=add('B',1),c=add('C',2),d=add('D',3);
 const candidates=()=>studyActivityCandidates(readPlannerData(s),undefined,{date:today,subjectId:'p'});
 const find=q=>candidates().find(x=>x.materialQuestionId===q.id);
 assert.equal(find(a).difficultyPreference,'entry');assert.equal(find(c).difficultyPreference,undefined);
 const feedback={earned:9,max:10,points:[{criterion:'Synthetic criterion',available:10,awarded:9,feedback:'Almost complete'}],workedAnswer:'Reviewed feedback',next:'Check remaining step',mistakeType:'other'};
 for(const [q,offset] of [[a,1],[b,3]]){
  const r=applyMaterialCommand(s,{kind:'record-material-attempt',questionId:q.id,questionReviewedAt:q.reviewedAt,expectedSections:q.sectionIds,attemptId:'a-'+offset,sessionId:'s-'+offset,mode:'online',assistance:'none',feedback},at+offset*DAY);
  assert.ok(r.snapshot,r.error);s=r.snapshot;
 }
 assert.equal(find(c).difficultyPreference,'step-up');assert.equal(find(d).difficultyPreference,undefined);
 const selected=chooseStudyActivity([find(d),find(c)],30,new Set());
 assert.equal(selected.materialQuestionId,c.id);assert.match(selected.reason,/two distinct spaced strong attempts/);
 assert.equal(chooseStudyActivity([{...find(d),priority:find(c).priority+1},find(c)],30,new Set()).materialQuestionId,d.id);
 const hw={id:'hw',kind:'homework',subjectId:'p',title:'Homework',minutes:10,minimum:10,priority:1,essential:true,reason:'Deadline',instructions:'Complete'};
 assert.equal(chooseStudyActivity([find(c),hw],30,new Set()).id,'hw');
 const remapped=applyMaterialCommand(s,{kind:'remap-material-question',questionId:c.id,sectionIds:[chapter.sections[1].id],reviewed:true},at+10*DAY);
 assert.ok(remapped.snapshot,remapped.error);
 assert.equal(readStudyMaterials(remapped.snapshot).questions.find(q=>q.id===c.id).reviewedDifficulty,undefined);
});
