import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateScientific,pressKey} from '../preview/src/features/tools/scientific-calculator.ts';
import {bestSix,targetCombinations} from '../preview/src/features/cao/points.ts';
test('scientific calculator closes open brackets, rounds off trig noise and applies postfix keys',()=>{
 for(const [expr,expected] of [['sin(90',1],['2*(3+4',14],['sin(180)',0],['cos(90)',0],['tan(180)',0],['tan(45)',1]])assert.ok(Math.abs(evaluateScientific(expr,'DEG')-expected)<1e-10,expr);
 assert.equal(evaluateScientific('sin(180)','DEG'),0);
 assert.throws(()=>evaluateScientific('tan(90)','DEG'),/undefined/);
 assert.equal(evaluateScientific(pressKey('4','1/(',false),'DEG'),.25);
 assert.equal(evaluateScientific(pressKey('','1/(',false)+'5','DEG'),.2);
 assert.equal(evaluateScientific(pressKey('-3','^2',true),'DEG'),9);
 assert.equal(evaluateScientific(pressKey('5','10^(',false)+'2','DEG'),500);
 assert.equal(pressKey('12','7',true),'7');
});
test('scientific calculator preserves precedence, constants, angle modes and common functions',()=>{
 for(const [expr,expected] of [['-2^2',-4],['2^3^2',512],['2(3+4)',14],['sin(30)',.5],['5!',120],['nCr(5,2)',10],['nPr(5,2)',20],['root(3,-8)',-2],['log(8,2)',3],['10 mod 3',1],['| -5 |',5],['Ans+1',8],['25%',.25]])assert.ok(Math.abs(evaluateScientific(expr,'DEG',7)-expected)<1e-10,expr);
 assert.ok(Math.abs(evaluateScientific('sin(pi/2)','RAD')-1)<1e-10);
 for(const expr of ['constructor(1)','toString(1)','sqrt(-1)','1/0','sin(1,2)','root(2,-4)','5 mod 0','2+','min()'])assert.throws(()=>evaluateScientific(expr,'DEG'),expr);
});
test('CAO points count eligible mathematics bonus once, select six and offer target combinations',()=>{
 const rows=Array.from({length:7},(_,i)=>({id:String(i),grade:i===6?'O1':'H1',maths:i===0}));
 const result=bestSix(rows);assert.equal(result.total,625);assert.equal(result.counted.has('6'),false);
 assert.equal(bestSix([{id:'m',grade:'H7',maths:true}]).total,37);
 assert.throws(()=>bestSix([{id:'a',grade:'H1',maths:true},{id:'b',grade:'H2',maths:true}]));
 assert.deepEqual(targetCombinations(625,true),[{total:625,label:'6×H1 (+25 eligible HL Maths bonus)'}]);
 assert.deepEqual(targetCombinations(625,false),[]);
 assert.ok(targetCombinations(500,true).every(r=>r.total>=500));
});
