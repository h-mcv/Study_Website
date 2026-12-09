import { polynomial } from '../../../../study-prep/math.js';

export type CalculusMode = 'differentiate' | 'integrate';
type Term = [number, number];

function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Error('The result exceeds the supported numerical range.');
  return value;
}

function readBound(value: string): number {
  if (!value.trim() || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) {
    throw new Error('Enter a finite numerical value.');
  }
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > 1e6) throw new Error('Use numerical values within ±1 million.');
  return n;
}

function termsOf(result: ReturnType<typeof polynomial>): Term[] {
  return Array.from(result.terms, ([power, coefficient]) => [finite(Number(power)), finite(Number(coefficient))] as Term)
    .filter(([, coefficient]) => coefficient !== 0);
}

function evaluate(terms: readonly Term[], x: number): number {
  return finite(terms.reduce((sum, [power, coefficient]) => finite(sum + finite(coefficient * x ** power)), 0));
}

function originalTerms(source: string): Term[] {
  // Recover the polynomial from its antiderivative; the shared parser remains
  // authoritative. Used only for numerical evaluation at the tangent point.
  return termsOf(polynomial(source, 'integrate')).map(([power, coefficient]) => [power - 1, finite(power * coefficient)]);
}

function validateSource(source: string): string {
  const clean = source.trim().replaceAll('−', '-');
  if (!clean || clean.length > 350) throw new Error('Enter a polynomial of at most 350 characters.');
  // The legacy engine strips multiplication symbols. Reject misplaced stars
  // before delegating, rather than silently treating 2*3 as 23.
  if (/\*/.test(clean.replace(/(\d)\s*\*\s*(?=x)/gi, '$1'))) throw new Error('Use expanded polynomial terms such as 3x^2 - 2x + 5.');
  if (/(?:\d|\.)\s+(?:\d|\.)/.test(clean)) throw new Error('Do not separate digits with spaces.');
  return clean;
}

export function calculatePolynomial(source: string, mode: CalculusMode, point?: string, interval?: { lower: string; upper: string }) {
  const clean = validateSource(source);
  const result = polynomial(clean, mode);
  const terms = termsOf(result);
  let tangent: { x: number; y: number; slope: number; intercept: number } | null = null;
  let definite: { lower: number; upper: number; lowerValue: number; upperValue: number; signedIntegral: number } | null = null;
  if (mode === 'differentiate' && point !== undefined) {
    const x = readBound(point);
    const y = evaluate(originalTerms(clean), x);
    const slope = evaluate(terms, x);
    tangent = { x, y, slope, intercept: finite(y - slope * x) };
  }
  if (mode === 'integrate' && interval !== undefined) {
    const lower = readBound(interval.lower);
    const upper = readBound(interval.upper);
    const lowerValue = evaluate(terms, lower);
    const upperValue = evaluate(terms, upper);
    definite = { lower, upper, lowerValue, upperValue, signedIntegral: finite(upperValue - lowerValue) };
  }
  // The existing engine formats to eight significant figures and suppresses
  // very small terms. Reuse its steps, but keep nonzero terms in the result.
  const answer = terms.slice().sort((a, b) => b[0] - a[0]).map(([power, coefficient], i) => {
    const magnitude = Math.abs(coefficient);
    const prefix = coefficient < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '';
    const variable = power ? 'x' + (power === 1 ? '' : '^' + power) : '';
    const number = magnitude === 1 && power ? '' : String(Number(magnitude.toPrecision(8)));
    return prefix + number + variable;
  }).join('') || '0';
  return { answer: answer + (mode === 'integrate' ? ' + C' : ''), steps: result.steps, tangent, definite };
}
