import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessmentGrade, marksNeeded, examCalendar, initialData, recordAttempt, mastery, makeStudyPlan, projectStages, day} from '../study-prep/model.js';
import {assessmentPreset, officialExams} from '../study-prep/content.js';
import {matrixOperation, parseMatrix, polynomial, expression, balanceEquation, distribution} from '../study-prep/math.js';
import {referencePages} from '../study-prep/pages.js';
import {tools} from '../study-prep/catalog.js';
import {nativeTools, sectionLink} from '../study-prep/routes.js';

test('marks-needed calculation includes each component and handles unreachable grades', () => {
    const Spanish = assessmentPreset('spanish',2027,'O');
    assert.deepEqual(Spanish.other,[['Oral',20],['Aural',25]]);
    assert.equal(marksNeeded(80,60,[{weight:40,mark:80}]).required,80);
    assert.deepEqual(marksNeeded(90,60,[{weight:40,mark:50}]),{required:116.66666666666667,maximum:80,possible:false});
    assert.throws(() => marksNeeded(80,65,[{weight:40,mark:50}]));
    assert.equal(assessmentGrade(85,'jc'),'Distinction');
    assert.equal(assessmentGrade(84.9,'jc'),'Higher Merit');
    assert.equal(assessmentPreset('chemistry',2026,'H').written,100);
    assert.equal(assessmentPreset('chemistry',2027,'H').written,60);
});

test('practice evidence is cohort-specific, recency weighted and deduplicates mistake prompts', () => {
    const data = initialData();
    const now = 1765000000000;
    for (const [score,at,year] of [[0,now-90*day,2027],[1,now,2027],[0,now,2028]]) {
        recordAttempt(data,{subject:'physics',topic:'Dynamics',source:'paper',score,year,
            mistake:score === 0 ? {prompt:'Find the acceleration',answer:'a = Δv / t',type:'formula'} : null},at);
    }
    assert.equal(mastery(data.attempts,'physics','dynamics',2027,now).score,80);
    assert.equal(mastery(data.attempts,'physics','dynamics',2028,now).score,0);
    assert.equal(mastery(data.attempts,'physics','dynamics',2029,now).score,null);
    assert.equal(data.mistakes.length,1);
    assert.equal(data.mistakes[0].count,2);
    assert.equal(data.mistakes[0].type,'formula');
});

test('daily study plan prioritises imminent work, excludes completed blocks and stays within the budget', () => {
    const rows = [
        {id:'exam',days:1,score:72,minutes:25},
        {id:'completed',days:0,score:0,minutes:15},
        {id:'review',days:45,score:40,carry:true,minutes:25}
    ];
    const result = makeStudyPlan(rows,35,['completed']);
    assert.deepEqual(result.map(({id,minutes})=>[id,minutes]),[['exam',25],['review',10]]);
    const stages = projectStages('2027-01-21','2027-01-01');
    assert.equal(stages[0].date,'2027-01-01');
    assert.equal(stages.at(-1).date,'2027-01-20');
});

test('exam data keeps cycle and year distinct and calendar converts Dublin summer time', () => {
    const english = officialExams('lc',2026).find(exam => exam.title==='English Paper 1');
    assert.equal(english.date,'2026-06-03');
    const calendar = examCalendar([english,{id:'custom',title:'Résumé, notes; extra',date:'2027-01-01'}]);
    assert.match(calendar,/DTSTART:20260603T083000Z\r\n/);
    assert.match(calendar,/SUMMARY:Résumé\\, notes\\; extra\r\n/);
    assert.match(calendar,/DTSTART;VALUE=DATE:20270101\r\n/);
    assert.ok(officialExams('jc',2026).some(exam=>exam.title==='Science'));
    assert.equal(officialExams('jc',2027).length,0);
    assert.ok(officialExams('lc',2027).every(exam=>exam.date<'2027-06-01'));
});

test('graph and polynomial calculators respect exponent precedence without evaluating code', () => {
    assert.equal(expression('-2^2 + 2x')(3),2);
    assert.equal(expression('2^3^2')(0),512);
    assert.equal(expression('2(x+1)')(3),8);
    assert.throws(() => expression('globalThis.alert(1)'));
    assert.equal(polynomial('3x^2 - 2x + 5','differentiate').answer,'6x − 2');
    assert.equal(polynomial('3x^2 - 2x + 5','integrate').answer,'x^3 − x^2 + 5x + C');
});

test('matrix, probability and chemical calculations handle invalid and boundary inputs', () => {
    assert.deepEqual(matrixOperation(parseMatrix('1 2\n3 4'),parseMatrix('2 0\n1 2'),'multiply'),[[4,4],[10,8]]);
    assert.throws(()=>matrixOperation(parseMatrix('1 2\n2 4'),null,'inverse'));
    assert.equal(distribution('binomial',5,1,5).exact,1);
    assert.equal(distribution('poisson',0,0,1).cumulative,1);
    assert.equal(balanceEquation('Fe + O2 -> Fe2O3'),'4Fe + 3O2 → 2Fe2O3');
    assert.equal(balanceEquation('Ca(OH)2 + HCl -> CaCl2 + H2O'),'Ca(OH)2 + 2HCl → CaCl2 + 2H2O');
    assert.throws(()=>balanceEquation('H2 -> CO2'));
});

test('tools and reference links point to their native pages and filter LC-only tools', () => {
    const catalogue = nativeTools('lc');
    for (const id of Object.keys(tools)) assert.ok(catalogue[id]);
    assert.equal(catalogue['biology-diagram-trainer'][4],'biology');
    assert.equal(catalogue['marks-needed-calculator'][4],'marks');
    assert.ok(!nativeTools('jc')['cao-eligibility-checker']);
    assert.ok(!nativeTools('jc')['marks-needed-calculator']);
    assert.equal(sectionLink('today'),'/study?section=today');
    assert.equal(sectionLink('questions','&subject=physics'),'/past-papers?section=questions&subject=physics');
    assert.equal(sectionLink('oral','subject=irish'),'/tools/oral-practice?subject=irish');
    const lc = referencePages('lc','StudyLC','https://studylc.example.test');
    assert.ok(lc.find(page=>page.path==='/leaving-cert/maths/differentiation/').html.includes('/past-papers?section=questions'));
    const jc = referencePages('jc','StudyJC','https://studyjc.example.test');
    assert.ok(jc.find(page=>page.path==='/junior-cycle/exam-timetable/2027/').html.includes('/tests-and-exams?section=exams'));
});
