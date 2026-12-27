import test from 'node:test';
import assert from 'node:assert/strict';
import {examNotation} from '../preview/src/features/papers/exam-notation.ts';

test('maths from real generated papers prints as symbols, not source code',()=>{
 assert.equal(examNotation(String.raw`$$E = 9000\text{ J}$$`),'E = 9000 J');
 assert.equal(examNotation(String.raw`$$\frac{\$29.2 - \$14.8}{\$14.8} \times 100 = 97.3\%$$`),'($29.2 - $14.8)/$14.8 × 100 = 97.3%');
 assert.equal(examNotation(String.raw`price $P_e \uparrow$, work $\Phi$, mean $\bar{x}$, $a \propto F$`),'price P_e ↑, work Φ, mean x̄, a ∝ F');
});

test('vectors and arrows written without delimiters are converted',()=>{
 assert.equal(examNotation(String.raw`along the \vec{i}-axis \Rightarrow done`),'along the i\u20d7-axis ⇒ done');
});

test('fractions and degrees read naturally',()=>{
 assert.equal(examNotation(String.raw`$\tan\theta = \frac{x}{D}$ at $25^\circ$C and $90^{\circ}$`),'tanθ = x/D at 25°C and 90°');
 assert.equal(examNotation(String.raw`$\frac{1}{2}CV^2$ and $\frac{a+b}{2}$`),'(1/2)CV² and (a+b)/2');
});

test('plain dollar amounts are left alone',()=>{
 for(const text of ['It costs $5 and then $10 more',String.raw`Costs \$5 and \$10`])assert.equal(examNotation(text),text);
});
