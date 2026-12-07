import { useState, type FormEvent } from 'react';
import { format } from '../../../../study-prep/math.js';
import { Button, Checkbox, TextInput } from '../../ui/controls';
import { calculatePolynomial, type CalculusMode } from './calculus';
import '../../ui/tokens.css';

function CalculusCalculator({ mode }: { mode: CalculusMode }) {
  const derivative = mode === 'differentiate';
  const [evaluate, setEvaluate] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof calculatePolynomial> | null>(null);
  const [error, setError] = useState('');
  function clear() { setResult(null); setError(''); }
  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      setResult(calculatePolynomial(String(fields.get('expression') ?? ''), mode,
        derivative && evaluate ? String(fields.get('point') ?? '') : undefined,
        !derivative && evaluate ? { lower: String(fields.get('lower') ?? ''), upper: String(fields.get('upper') ?? '') } : undefined));
      setError('');
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : 'Check the polynomial and numerical inputs.');
    }
  }
  return <>
    <h1>{derivative ? 'Differentiation calculator' : 'Integration calculator'}</h1>
    <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate} onChange={clear}>
      <TextInput label="Polynomial in x" name="expression" defaultValue="3x^2 - 2x + 5" maxLength={350} required
        description="Use expanded terms with non-negative whole-number exponents. Products of expressions, trigonometric and other non-polynomial functions are not supported yet." />
      <Checkbox label={derivative ? 'Evaluate derivative and tangent at a point' : 'Calculate a definite integral'} checked={evaluate}
        onChange={value => { setEvaluate(value); clear(); }} />
      {evaluate && (derivative
        ? <TextInput label="x-coordinate" name="point" type="number" step="any" min={-1e6} max={1e6} defaultValue={2} required />
        : <div className="planner-fields">
          <TextInput label="Lower bound" name="lower" type="number" step="any" min={-1e6} max={1e6} defaultValue={0} required />
          <TextInput label="Upper bound" name="upper" type="number" step="any" min={-1e6} max={1e6} defaultValue={2} required />
        </div>)}
      <Button type="submit">{derivative ? 'Differentiate' : 'Integrate'}</Button>
    </form>
    <div aria-live="polite">
      {error && <p>{error}</p>}
      {result && <section className="study-panel">
        <h2>{derivative ? 'Derivative' : 'Antiderivative'}</h2>
        <p><strong>{result.answer}</strong></p>
        <p>{derivative ? 'Power rule: multiply by the exponent, then reduce the exponent by one. Constants differentiate to zero.' : 'Power rule: add one to the exponent, then divide by the new exponent. Add the constant C.'}</p>
        <h3>Term-by-term working</h3>
        <ol>{result.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
        {result.tangent && <>
          <h3>Tangent at x = {format(result.tangent.x)}</h3>
          <p>Point: ({format(result.tangent.x)}, {format(result.tangent.y)})</p>
          <p>Slope: {format(result.tangent.slope)}</p>
          <p>y = {format(result.tangent.slope)}x {result.tangent.intercept < 0 ? '−' : '+'} {format(Math.abs(result.tangent.intercept))}</p>
        </>}
        {result.definite && <>
          <h3>Definite integral (signed)</h3>
          <p>F({format(result.definite.upper)}) − F({format(result.definite.lower)}) = {format(result.definite.upperValue)} − ({format(result.definite.lowerValue)})</p>
          <p>Signed integral: <strong>{format(result.definite.signedIntegral)}</strong></p>
          <p>This is signed accumulation, not necessarily geometric area. Reversing the bounds reverses the sign.</p>
        </>}
        <p>Numerical values and coefficients may be rounded. For exact fractions, use the displayed division steps.</p>
      </section>}
    </div>
  </>;
}

export function DifferentiationCalculator() { return <CalculusCalculator mode="differentiate" />; }
export function IntegrationCalculator() { return <CalculusCalculator mode="integrate" />; }
