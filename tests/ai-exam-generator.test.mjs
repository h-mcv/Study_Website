import test from 'node:test';
import assert from 'node:assert/strict';
import {packFormatRows,formatEvidenceRows,decodeExamPlan,decodeExamQuestion,resemblesSource,examReferencePairs,subjectExamTemplates,officialExamCurriculumId} from '../preview/src/features/papers/exam-generator.ts';

const slot={id:'1',marks:10,style:'Short answer'};
const plan={minutes:120,total:20,instructions:'Answer two.',sections:[{title:'A',instructions:'Choose two.',choose:2,questions:[slot,{...slot,id:'2'},{...slot,id:'3'}]}]};
test('exam blueprint checks the attainable total and choice rules',()=>{
 assert.ok(decodeExamPlan(plan));
 assert.equal(decodeExamPlan({...plan,total:30}),undefined);
 assert.equal(decodeExamPlan({...plan,sections:[{...plan.sections[0],questions:[slot,slot]}]}),undefined);
 assert.equal(decodeExamPlan({...plan,sections:[{...plan.sections[0],questions:[slot,{...slot,id:'2',marks:15},{...slot,id:'3'}]}]}),undefined);
});
test('question validation requires exact marks and matching rubric',()=>{
 const part={label:'a',prompt:'Explain the concept.',marks:10,answer:'Example answer',criteria:[{marks:6,description:'Concept'},{marks:4,description:'Example'}]};
 const question={id:'1',topic:'Topic',outcome:'Explain concepts',stimulus:'',parts:[part]};
 assert.ok(decodeExamQuestion(question,slot));
 assert.equal(decodeExamQuestion({...question,id:'2'},slot),undefined);
 assert.equal(decodeExamQuestion({...question,parts:[{...part,marks:9}]},slot),undefined);
 assert.equal(decodeExamQuestion({...question,parts:[{...part,criteria:[{marks:5,description:'Partial'}]}]},slot),undefined);
});
test('number-only changes are caught',()=>{
 assert.ok(resemblesSource('A company produces 300 units each week and sells them for 20 euro each. Calculate total revenue.','A company produces 200 units each week and sells them for 15 euro each. Calculate total revenue.'));
 assert.equal(resemblesSource('Explain two reasons that a central bank might increase the policy interest rate.','Calculate the acceleration of a ball moving along a horizontal surface.'),false);
});
test('references require matching years, level, language and component',()=>{
 const p=(year,kind='paper',label='Higher Level Paper 1')=>({id:'lc/maths/'+year+'/'+kind+'.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year,label,language:'English',kind,level:'higher',bytes:100});
 const selected=p(2026),older=p(2025),scheme=p(2026,'scheme','Higher Level Paper 1 Marking Scheme'),olderScheme=p(2025,'scheme','Higher Level Paper 1 Marking Scheme');
 assert.equal(examReferencePairs(selected,[selected,older,scheme,olderScheme]).length,2);
 assert.throws(()=>examReferencePairs(selected,[selected,scheme]));
});

test('subject list chooses latest supported paper for each format, never an AI paper or aural exam',()=>{
 const make=(year,level='higher',component='Paper 1',kind='paper')=>({id:'lc/maths/'+year+'/'+level+'-'+component.replaceAll(' ','-')+'-'+kind+'.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year,label:component+' '+level+' level'+(kind==='scheme'?' marking scheme':''),language:'English',kind,level,bytes:100});
 const docs=[2025,2026].flatMap(year=>['higher','ordinary'].flatMap(level=>['Paper 1','Paper 2','Aural'].flatMap(component=>[make(year,level,component),make(year,level,component,'scheme')])));
 docs.push({...make(2027),generated:true});
 const templates=subjectExamTemplates(docs,'maths');
 assert.equal(templates.length,4);assert.ok(templates.every(p=>p.year===2026&&!p.generated));assert.equal(templates[0].level,'higher');
 assert.deepEqual(subjectExamTemplates(docs,'other'),[]);
 assert.equal(officialExamCurriculumId({...make(2026),cycle:'jc',subjectName:'Spanish'}),'jc-modern-foreign-languages');
});

test('oversized exam structures are split into bounded groups without dropping facts',()=>{
 const entries=Array.from({length:80},(_,i)=>({quote:'Question '+i+' '+('official instruction '.repeat(15)),guidance:'Preserve allocation '+i}));
 const rows=formatEvidenceRows(entries);
 assert.ok(rows.join('\n').length>14500);
 const groups=packFormatRows(rows,12000);
 assert.ok(groups.length>1);
 assert.ok(groups.every(group=>group.length<=12000));
 assert.deepEqual(groups.flatMap(group=>group.split('\n')),rows);
 assert.deepEqual(packFormatRows([rows[0],rows[0]],12000),[rows[0]]);
});
