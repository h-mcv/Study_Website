import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePracticeExpression as calc,needsPracticeCalculator as needs} from '../preview/src/features/flashcards/practice-calculator.ts';
test('calculator respects precedence, scientific notation, signs, powers and percentages',()=>{
 for(const [input,expected] of [['2+3×4','14'],['(2+3)*4','20'],['2^3^2','512'],['-2^2','-4'],['2^-3','0.125'],['sqrt(81)+1','10'],['√(16)','4'],['150*20%','30'],['6.02e23/2','3.01e+23'],['.5+0.25','0.75'],['1/3','0.333333333333']])assert.equal(calc(input),expected,input);
 for(const input of ['', '1/0','sqrt(-1)','2+','(2','2abc','alert(1)','constructor.constructor(1)','2;3','1e999','2'.repeat(161)])assert.equal(calc(input),null,input);
});
test('calculator appears for calculation tasks, not ordinary recall',()=>{
 for(const question of [{question:'Calculate the acceleration.'},{question:'A car moves 120 m in 10 s. Find its speed.'},{question:'What is 15% of 240?'},{question:'What is 7 × 6?'},{question:'Find the result',taskData:{numericCriterion:{}}},{question:'Complete the checkpoints',taskData:{workingCriterion:{}}}])assert.equal(needs(question),true,question.question);
 for(const question of [{question:'State the formula for kinetic energy.'},{question:'Explain how to calculate acceleration.'},{question:'Define velocity.'},{question:'Calculate 4+5 without a calculator.'},{question:'Calculate 4+5',type:'timeline'},{question:'Name the three factors of production.'}])assert.equal(needs(question),false,question.question);
});
