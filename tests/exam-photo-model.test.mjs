import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeExamPhoto,examPhotoDraft} from '../preview/src/features/assessments/exam-photo-model.ts';
test('valid photo rows preserve missing information and match only exact unique subjects',()=>{
 const rows=decodeExamPhoto({rows:[{subject:' Physics ',date:'2027-01-05',start:'9:30',end:'11:30',notes:' Bring calculator '},{subject:'External subject',date:'',start:'',end:'',notes:''}]});
 assert.equal(rows[0].start,'09:30');assert.equal(rows[0].notes,'Bring calculator');
 const draft=examPhotoDraft(rows,[{id:'p',label:'Physics'}],'2026-12-08');
 assert.equal(draft.start,'2027-01-05');assert.equal(draft.end,'2027-01-05');assert.equal(draft.sittings[0].subjectId,'p');
 assert.equal(draft.sittings[1].subjectId,'');assert.equal(draft.sittings[1].customName,'External subject');assert.equal(draft.sittings[1].date,'');assert.equal(draft.sittings[1].start,'');
 assert.equal(examPhotoDraft(rows,[{id:'p',label:'Physics'},{id:'p2',label:'Physics'}],'2026-12-08').sittings[0].subjectId,'');
});
test('photo output must be bounded and date/time validated',()=>{
 const row={subject:'Maths',date:'2027-01-05',start:'09:30',end:'11:30',notes:''};
 for(const value of [null,{}, {rows:[{...row,date:'2027-02-31'}]}, {rows:[{...row,end:'09:00'}]}, {rows:[{...row,subject:''}]},{rows:[{...row,notes:42}]},{rows:Array(61).fill(row)}])assert.equal(decodeExamPhoto(value),undefined);
 assert.deepEqual(decodeExamPhoto({rows:[]}),[]);
});
