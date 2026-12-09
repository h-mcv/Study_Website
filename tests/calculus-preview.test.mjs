import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatePolynomial } from '../preview/src/features/tools/calculus.ts';

test('polynomial derivatives and tangent use the existing engine', () => {
  const result = calculatePolynomial('3x^2 - 2x + 5', 'differentiate', '2');
  assert.equal(result.answer, '6x − 2');
  assert.deepEqual(result.tangent, { x: 2, y: 13, slope: 10, intercept: -7 });
  assert.equal(calculatePolynomial('7', 'differentiate').answer, '0');
  assert.equal(calculatePolynomial('x^2-x^2', 'differentiate').answer, '0');
  assert.equal(calculatePolynomial('2*x^3', 'differentiate').answer, '6x^2');
  assert.equal(calculatePolynomial('0.000000000000001x', 'differentiate').answer, '1e-15');
});

test('indefinite and signed definite integration retain the constant and bounds', () => {
  const source = '3x^2 - 2x + 5';
  const integrate = (lower, upper) => calculatePolynomial(source, 'integrate', undefined, { lower, upper });
  assert.equal(integrate('0', '2').answer, 'x^3 − x^2 + 5x + C');
  assert.equal(integrate('0', '2').definite.signedIntegral, 14);
  assert.equal(integrate('2', '0').definite.signedIntegral, -14);
  assert.equal(integrate('2', '2').definite.signedIntegral, 0);
  assert.equal(calculatePolynomial('x', 'integrate', undefined, { lower: '-1', upper: '1' }).definite.signedIntegral, 0);
  assert.equal(calculatePolynomial('x^2', 'integrate').answer, '0.33333333x^3 + C');
});

test('invalid input, unsupported syntax and overflow fail instead of inventing results', () => {
  for (const expression of ['', 'sin(x)', 'x^-1', '2*3x', '2 3x', '(x+1)^2', 'x; alert(1)']) {
    assert.throws(() => calculatePolynomial(expression, 'differentiate'), expression);
  }
  for (const x of ['', 'Infinity', '0x10', '1000001']) assert.throws(() => calculatePolynomial('x', 'differentiate', x));
  assert.throws(() => calculatePolynomial('x^99', 'integrate', undefined, { lower: '0', upper: '1000000' }));
});
