import assert from 'node:assert/strict';
import {test} from 'node:test';
import {acidity,convertUnits,ELEMENTS,molarity,periodicPos,quadratic,readability,significantFigures,simultaneous,solveMotion,solveTriangle,statistics} from '../preview/src/features/tools/legacy-calculations.ts';
test('exact quadratic and simultaneous roots including fractions and degenerate cases',()=>{
 assert.deepEqual(quadratic('1','-3','2').exact,['2','1']);
 assert.deepEqual(quadratic('0','1/2','-1').exact,['2']);
 assert.equal(quadratic('1','0','1').kind,'complex');
 assert.equal(quadratic('0','0','0').kind,'all');
 assert.deepEqual(quadratic('2','-4','-3').exact,['1 + √10/2','1 − √10/2']);
 assert.deepEqual(quadratic('1','0','-2').exact,['√2','−√2']);
 assert.deepEqual(quadratic('1','-1','-1').exact,['1/2 + √5/2','1/2 − √5/2']);
 assert.deepEqual(quadratic('1','2','5').exact,['-1 ± 2 i']);
 assert.deepEqual(quadratic('1','0','1').exact,['i','-i']);
 assert.deepEqual(quadratic('1','0','2').exact,['√2 i','-√2 i']);
 assert.deepEqual(simultaneous(['2','1','5','1','3','5']).exact,['2','1']);
 assert.equal(simultaneous(['0','0','1','0','0','0']).kind,'none');
 assert.equal(simultaneous(['1','2','3','2','4','6']).kind,'infinite');
});
test('motion and triangle calculations reject invalid solutions',()=>{
 assert.deepEqual(solveMotion({u:0,v:null,a:2,t:3,s:null}),[{u:0,v:6,a:2,t:3,s:9}]);
 assert.throws(()=>solveMotion({u:0,v:2,a:-1,t:null,s:null}));
 assert.equal(solveMotion({u:10,v:null,a:-10,t:null,s:3}).length,2);
 assert.equal(solveTriangle({opp:3,adj:4,hyp:null,angle:null}).hyp,5);
 assert.throws(()=>solveTriangle({opp:5,adj:null,hyp:4,angle:null}));
});
test('unit conversion, significant figures and chemistry preserve basic cases',()=>{
 assert.equal(convertUnits(100,'length','cm','m'),1);
 assert.equal(convertUnits(36,'speed','km/h','m/s'),10);
 assert.equal(convertUnits(1,'mass','stone','lb').toFixed(9),'14.000000000');
 assert.equal(convertUnits(0,'temperature','C','F'),32);
 assert.throws(()=>convertUnits(-1,'temperature','K','C'));
 assert.equal(significantFigures('12345.6',3).mantissa,'1.23');
 assert.equal(significantFigures('1.2',3).mantissa,'1.20');
 for(const [value,digits,rounded] of [['100',1,'100'],['123456',3,'123000'],['1500',2,'1500'],['99.96',3,'100'],['0.004821',2,'0.0048'],['1.2',3,'1.20']])assert.equal(significantFigures(value,digits).rounded,rounded);
 assert.equal(acidity('ph',7).h,1e-7);
 assert.deepEqual(molarity(null,2,1),{c:.5,v:2,n:1});
});
test('legacy statistics, word counts and all elements',()=>{
 const r=statistics('1, 2, 3, 4, 5');
 assert.equal(r.mean,3);assert.equal(r.q1,1.5);assert.equal(r.q3,4.5);assert.equal(r.variance,2);
 assert.throws(()=>statistics('1, typo, 2'));
 assert.equal(readability('One sentence. Two sentences.').wordCount,4);
 assert.equal(ELEMENTS.length,118);
 assert.equal(new Set(ELEMENTS.map(e=>e.z)).size,118);
 assert.equal(new Set(ELEMENTS.map(e=>JSON.stringify(periodicPos(e.z)))).size,118);
});
