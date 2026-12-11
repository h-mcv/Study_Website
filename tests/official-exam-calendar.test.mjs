import test from 'node:test';
import assert from 'node:assert/strict';
import {readExamCalendar,filterExamCalendar,applyCalendarCommand,calendarFile} from '../preview/src/features/assessments/official-exam-calendar.ts';
test('official schedule uses known historical/provisional rows, distinguishes multiple papers and retains source labels',()=>{
 const snapshot={settings:{}};
 const lc=readExamCalendar(snapshot,'lc',2026);
 assert.equal(filterExamCalendar(lc.rows,{subjects:['maths'],level:'higher'}).filter(row=>row.title.includes('Paper')).length,2);
 assert.match(lc.detail,/Historical/);assert.match(readExamCalendar(snapshot,'lc',2027).detail,/provisional/);
 assert.equal(readExamCalendar(snapshot,'jc',2027).rows.length,0);
 assert.equal(readExamCalendar(snapshot,'lc',2028).rows.length,0);
 assert.match(calendarFile(lc.rows.filter(row=>row.title==='English Paper 1')),/DTSTART:20260603T083000Z/);
});
test('calendar edits preserve unrelated examPrep records and personal dates in the original schema',()=>{
 const snapshot={settings:{},examPrep:{attempts:[{id:'keep'}],exams:[],examFilters:{jc2026:{subjects:['maths'],level:''}},unknown:true}};
 const command={kind:'add',cycle:'lc',year:2027,subject:'maths',title:'Mock paper',date:'2027-02-01',start:'09:30',end:'11:00'};
 const added=applyCalendarCommand(snapshot,command).snapshot;
 assert.deepEqual(added.examPrep.attempts,snapshot.examPrep.attempts);assert.equal(added.examPrep.unknown,true);
 const id=added.examPrep.exams[0].id;assert.equal(readExamCalendar(added,'lc',2027).rows.find(row=>row.id===id).title,'Mock paper');
 assert.equal(readExamCalendar(added,'jc',2027).rows.length,0);
 assert.ok(applyCalendarCommand(added,{...command,end:'08:00'}).error);
 assert.ok(applyCalendarCommand(added,{kind:'remove',cycle:'jc',year:2027,id}).error);
 const filtered=applyCalendarCommand(added,{kind:'filter',cycle:'lc',year:2027,filter:{subjects:['maths'],level:'higher'}}).snapshot;
 assert.deepEqual(filtered.examPrep.examFilters.jc2026,snapshot.examPrep.examFilters.jc2026);
 assert.equal(applyCalendarCommand(filtered,{kind:'remove',cycle:'lc',year:2027,id}).snapshot.examPrep.exams.length,0);
});

test('ambiguous records are not presented as editable and calendar filtering leaves selected exam cohort unchanged',()=>{const snapshot={settings:{},examPrep:{year:2028,exams:[]}};const command={kind:'add',cycle:'lc',year:2027,subject:'maths',title:'Mock',date:'2027-01-20',start:'09:00',end:'11:00'};const saved=applyCalendarCommand(snapshot,command).snapshot;assert.equal(saved.examPrep.year,2028);const row=saved.examPrep.exams[0];const damaged={...saved,examPrep:{...saved.examPrep,exams:[row,row]}};assert.equal(readExamCalendar(damaged,'lc',2027).rows.filter(r=>r.custom).length,0);assert.ok(applyCalendarCommand(damaged,{kind:'remove',cycle:'lc',year:2027,id:row.id}).error);assert.ok(applyCalendarCommand(snapshot,{...command,subject:'not-a-subject'}).error);});
