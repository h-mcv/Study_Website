import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readLegacyInsights,resultPercent} from '../preview/src/features/insights/legacy-insights.ts';
test('legacy result conversions preserve raw percentages and original grade midpoints',()=>{
 assert.deepEqual(resultPercent({percent:0}),{percent:0,estimated:false});
 assert.deepEqual(resultPercent({markingType:'lc',band:1}),{percent:95,estimated:true});
 assert.deepEqual(resultPercent({markingType:'jc',jcGrade:'higherMerit'}),{percent:77,estimated:true});
 assert.deepEqual(resultPercent({markingType:'letter',letter:'F'}),{percent:35,estimated:true});
 assert.equal(resultPercent({percent:Infinity,markingType:'lc',band:1}),null);
 assert.equal(resultPercent({markingType:'lc',band:9}),null);
});
test('same snapshot results, original CAO-style calculation and inclusive logged-minute window',()=>{
 const snapshot={settings:{},subjects:[{id:'m',name:'Maths',taxonomyId:'maths'}],
 exams:[{kind:'mock',end:'2026-03-10',sittings:[{subjectId:'m',result:{markingType:'lc',level:'H',band:2}}]}],
 pastPapers:[{subjectId:'m',year:2025,result:{percent:70}}],
 studyPlans:{'2026-02-17':{blocks:[{items:[{subjectId:'m',logged:true,minutes:20},{subjectId:'m',logged:false,minutes:40}]}]},'2026-03-10':{blocks:[{items:[{subjectId:'m',logged:true,minutes:30}]}]}}};
 const copy=structuredClone(snapshot),out=readLegacyInsights(snapshot);
 assert.deepEqual(out.observations.map(row=>[row.date,row.percent,row.loggedMinutes,row.dateEstimated]),[['2025-06-30',70,null,true],['2026-03-10',84.5,50,false]]);
 assert.equal(out.cao[0].points,113);assert.equal(out.cao[0].eligible,1);
 assert.deepEqual(snapshot,copy);
 assert.equal(readLegacyInsights({...snapshot,studyPlans:undefined}).observations[1].loggedMinutes,null);
 const exam=snapshot.exams[0];
 assert.equal(readLegacyInsights({...snapshot,exams:[{...exam,sittings:[...exam.sittings,...exam.sittings]}]}).cao.length,0);
});
