import { useState, type FormEvent } from 'react';
import { format } from '../../../../study-prep/math.js';
import { Button, SelectField, TextArea, TextInput } from '../../ui/controls';
import '../../ui/tokens.css';

import { calculateMatrix, matrixOperations as operations, needsSecondMatrix, type MatrixOperation as Operation } from './matrix-preview';

type Result = { rows: number[][]; operation: Operation } | { error: string };

export function MatrixCalculator() {
  const [operation, setOperation] = useState<Operation>('multiply');
  const [result, setResult] = useState<Result | null>(null);
  const twoMatrices = needsSecondMatrix(operation);

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const rows = calculateMatrix(String(form.get('a') ?? ''),String(form.get('b') ?? ''),String(form.get('scalar') ?? ''),operation);
      setResult({ rows, operation });
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : 'Check the matrix entries.' });
    }
  }

  return (
    <>
      <h1>Matrix calculator</h1>
      <p>Enter up to 5 × 5 values per matrix. Separate values with spaces and put each row on a new line.</p>
      <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={calculate} onChange={() => setResult(null)}>
        <SelectField label="Operation" value={operation}
          options={Object.entries(operations).map(([id, label]) => ({ id, label }))}
          onChange={value => {
            if (Object.hasOwn(operations, value)) { setOperation(value as Operation); setResult(null); }
          }} />
        <div className="matrix-inputs">
          <TextArea label="Matrix A" name="a" rows={5} maxLength={1024} required defaultValue={'1 2\n3 4'} />
          <div hidden={!twoMatrices}><TextArea label="Matrix B" name="b" rows={5} maxLength={1024} required={twoMatrices}
            disabled={!twoMatrices} defaultValue={'2 0\n1 2'} /></div>
        </div>
        {operation==='scalar'&&<TextInput label="Scalar" name="scalar" type="number" step="any" defaultValue={2} required/>}
        {operation==='solve'&&<p className="sl-help">Enter a square coefficient matrix A and one or more columns of constants in B. The result is X in A × X = B.</p>}
        <Button type="submit">Calculate</Button>
      </form>
      <p>Results use numerical arithmetic and may be rounded. Singular or unreliable systems are rejected.</p>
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
