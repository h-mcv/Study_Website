import { useState, type FormEvent } from 'react';
import { distribution, format } from '../../../../study-prep/math.js';
import { Button, SelectField, TextInput } from '../../ui/controls';
import '../../ui/tokens.css';

const methods = [{ id: 'binomial', label: 'Binomial' }, { id: 'poisson', label: 'Poisson' }];

export function ProbabilityCalculator() {
  const [method, setMethod] = useState('binomial');
  const [result, setResult] = useState<ReturnType<typeof distribution> | null>(null);
  const [error, setError] = useState('');
  const binomial = method === 'binomial';

  function clearResult() {
    setResult(null);
    setError('');
  }

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      setResult(distribution(method, Number(fields.get('trials')), Number(fields.get('parameter')), Number(fields.get('outcome'))));
      setError('');
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : 'Check the distribution inputs.');
    }
  }

  return <>
    <h1>Probability distribution calculator</h1>
    <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate} onChange={clearResult}>
      <SelectField label="Distribution" options={methods} value={method} onChange={setMethod} />
      <div className="planner-fields">
        {binomial && <TextInput name="trials" label="Number of trials (n)" type="number" min={0} max={1000} defaultValue={10} required />}
        <TextInput key={method} name="parameter" label={binomial ? 'Success probability (p)' : 'Mean (λ)'} type="number"
          min={0} max={binomial ? 1 : 1000} step="any" defaultValue={binomial ? 0.3 : 3} required />
        <TextInput name="outcome" label="Outcome (k)" type="number" min={0} max={1000} defaultValue={3} required />
      </div>
      <Button type="submit">Calculate probability</Button>
    </form>
    <div aria-live="polite">
      {error && <p>{error}</p>}
      {result && <table className="matrix-result">
        <caption>{binomial ? 'Binomial' : 'Poisson'} probability</caption>
        <thead><tr><th scope="col">Measure</th><th scope="col">Value</th></tr></thead>
        <tbody>{([
          ['P(X = k)', result.exact], ['P(X ≤ k)', result.cumulative], ['Mean', result.mean], ['Variance', result.variance]
        ] as const).map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{format(value)}</td></tr>)}</tbody>
      </table>}
    </div>
  </>;
}
