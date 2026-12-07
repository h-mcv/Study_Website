import { useState, type FormEvent } from 'react';
import { format, matrixOperation, parseMatrix } from '../../../../study-prep/math.js';

const operations = {
  add: 'Add',
  subtract: 'Subtract',
  multiply: 'Multiply',
  transpose: 'Transpose',
  determinant: 'Determinant',
  inverse: 'Inverse'
};
type Operation = keyof typeof operations;
type Result = { rows: number[][]; operation: Operation } | { error: string };

export function MatrixCalculator() {
  const [operation, setOperation] = useState<Operation>('multiply');
  const [result, setResult] = useState<Result | null>(null);
  const twoMatrices = operation === 'add' || operation === 'subtract' || operation === 'multiply';

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const a = parseMatrix(String(form.get('a') ?? ''));
      const b = twoMatrices ? parseMatrix(String(form.get('b') ?? '')) : null;
      const rows: number[][] = matrixOperation(a, b, operation);
      if (rows.some(row => row.some(value => !Number.isFinite(value)))) {
        setResult({ error: 'The result is too large to calculate. Try smaller values.' });
        return;
      }
      setResult({ rows, operation });
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : 'Check the matrix entries.' });
    }
  }

  return (
    <>
      <h1>Matrix calculator</h1>
      <p>Enter up to 5 × 5 values per matrix. Separate values with spaces and put each row on a new line.</p>
      <form className="study-panel matrix-form" onSubmit={calculate} onChange={() => setResult(null)}>
        <label>
          Operation
          <select value={operation} onChange={event => {
            const value = event.currentTarget.value;
            if (Object.hasOwn(operations, value)) setOperation(value as Operation);
          }}>
            {Object.entries(operations).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <div className="matrix-inputs">
          <label>Matrix A<textarea name="a" rows={5} maxLength={1024} required defaultValue={'1 2\n3 4'} /></label>
          <label hidden={!twoMatrices}>Matrix B<textarea name="b" rows={5} maxLength={1024} required={twoMatrices}
            disabled={!twoMatrices} defaultValue={'2 0\n1 2'} /></label>
        </div>
        <button type="submit">Calculate</button>
      </form>
      <div aria-live="polite">
        {result && ('error' in result ? <p>{result.error}</p> : (
          <table className="matrix-result">
            <caption>{operations[result.operation]} result</caption>
            <tbody>{result.rows.map((row, i) => <tr key={i}>
              {row.map((value, j) => <td key={j}>{format(value)}</td>)}
            </tr>)}</tbody>
          </table>
        ))}
      </div>
    </>
  );
}
