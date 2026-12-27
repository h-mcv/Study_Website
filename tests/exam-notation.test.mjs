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

test('limits, powers of ten and degrees are converted',()=>{
 assert.equal(examNotation(String.raw`$\int_0^1 x\,dx$, $3\times10^4$, $\log_2 8$, $90^{\circ}$`),'∫₀¹ x dx, 3×10⁴, log₂ 8, 90°');
});

test('lists and ranges of dollar amounts keep their currency signs',()=>{
 for(const text of ['Prices rose: $5, $10 and $20','Between $5-$10','From $5/$10 to $3 (or $4)','$5 million, up from US$3 million'])
  assert.equal(examNotation(text),text);
 assert.equal(examNotation('Pay $5, then solve $x^2$'),'Pay $5, then solve x²');
 assert.equal(examNotation(String.raw`$2, 4, 6$ and $3 \times 4$`),'2, 4, 6 and 3 × 4');
});
