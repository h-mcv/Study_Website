import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {officialExamCandidate,applyOfficialExamImport,officialExamYear,officialSessions} from '../preview/src/features/assessments/official-exam-import.ts';
import {readAssessments} from '../preview/src/features/assessments/assessment-model.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
const today='2027-01-10',subject=(id,taxonomyId,level='H',active=true,examSubject=true)=>({id,name:taxonomyId,taxonomyId,level,active,examSubject});
const state={settings:{graduationYear:2027},subjects:[subject('m','maths'),subject('i','irish','O'),subject('p','physics','H',false),subject('e','english','H',true,false),subject('s','spanish','')],exams:[],events:[]};
const session=(id,subject,date,levels,optional=false)=>({id,subject,title:id,date,start:'09:30',end:'11:30',levels,optional});
const sessions=[session('maths-1','maths','2027-06-02',['H','O']),session('maths-2','maths','2027-06-04',['H','O']),session('irish-h','irish','2027-06-07',['H']),session('irish-o','irish','2027-06-07',['O']),session('physics','physics','2027-06-08',['H']),session('english','english','2027-06-09',['H']),session('spanish','spanish','2027-06-10',['common']),session('elective','maths','2027-06-11',['H'],true)];
const timetable={cycle:'lc',year:2027,status:'published',source:'https://www.examinations.ie/misc-doc/test.pdf',publishedDate:today,sessions};
const catalog={schemaVersion:1,timetables:[timetable]};
test('no exam before release, for other cohorts or without matching active subjects',()=>{
 assert.equal(officialExamCandidate(state,'lc',today,{schemaVersion:1,timetables:[]}),null);
 assert.equal(officialExamCandidate(state,'lc','2027-01-09',catalog),null);
 assert.equal(officialExamCandidate(state,'jc',today,catalog),null);
 assert.equal(officialExamCandidate({...state,settings:{graduationYear:2028}},'lc',today,catalog),null);
 assert.equal(officialExamCandidate({...state,subjects:[]},'lc',today,catalog),null);
 assert.equal(officialExamCandidate(state,'lc',today,{...catalog,timetables:[{...timetable,status:'example'}]}),null);
 assert.equal(officialExamYear({settings:{graduationYear:2030}},'jc'),2027);
});
test('import is subject and level specific, with all papers but one grade record',()=>{
 const result=applyOfficialExamImport(state,'lc',2027,today,catalog);
 assert.ok('snapshot' in result);
 const saved=result.snapshot;
 const exam=saved.exams[0];
 assert.equal(exam.id,'sec-lc-2027');
 assert.deepEqual(exam.sittings.map(s=>s.subjectId),['m','i','s']);
 assert.deepEqual(exam.sittings[0].officialSessions.map(p=>p.id),['maths-1','maths-2']);
 assert.deepEqual(exam.sittings[1].officialSessions.map(p=>p.id),['irish-o']);
 assert.equal(exam.end,'2027-06-10');
 assert.equal(readAssessments(saved,today).assessments[0].sittings.length,3);
 assert.equal(readPlannerData(saved).exams[0].sittings.length,4);
 assert.equal(officialExamCandidate(saved,'lc',today,catalog),null);
 assert.equal(state.exams.length,0);
 assert.ok('error' in applyOfficialExamImport(saved,'lc',2027,today,catalog));
});
test('reject malformed session records and do not overwrite existing manual exam',()=>{
 assert.equal(officialSessions([sessions[0],sessions[0]],2027),null);
 assert.equal(officialSessions([{...sessions[0],end:'08:00'}],2027),null);
 assert.equal(officialExamCandidate({...state,exams:[{kind:'lc',start:'2027-06-02'}]},'lc',today,catalog),null);
});

test('historical sample and live catalog remain structurally valid',()=>{
 const sample=JSON.parse(readFileSync(new URL('../docs/official-exams/2026.example.json',import.meta.url),'utf8'));
 const live=JSON.parse(readFileSync(new URL('../preview/src/features/assessments/official-exam-timetables.json',import.meta.url),'utf8'));
 assert.equal(sample.schemaVersion,1);assert.equal(live.schemaVersion,1);
 for(const row of sample.timetables){assert.equal(row.status,'example');assert.ok(officialSessions(row.sessions,row.year));}
 const keys=new Set();
 for(const row of live.timetables){assert.equal(row.status,'published');assert.ok(['lc','jc'].includes(row.cycle));assert.match(row.source,/^https:\/\/www\.examinations\.ie\//);assert.match(row.publishedDate,/^\d{4}-\d{2}-\d{2}$/);assert.ok(officialSessions(row.sessions,row.year));const key=row.cycle+'-'+row.year;assert.ok(!keys.has(key));keys.add(key);}
});
