import { useState, type FormEvent } from 'react';
import { balanceEquation } from '../../../../study-prep/math.js';
import { Button, TextInput } from '../../ui/controls';
import '../../ui/tokens.css';

export function EquationBalancer() {
  const [result, setResult] = useState<{ equation: string } | { error: string } | null>(null);

  function balance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      setResult({ equation: balanceEquation(String(fields.get('equation') ?? '')) });
    } catch (reason) {
      setResult({ error: reason instanceof Error ? reason.message : 'Check the equation.' });
    }
  }

  return <>
    <h1>Chemical equation balancer</h1>
    <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={balance} onChange={() => setResult(null)}>
      <TextInput name="equation" label="Unbalanced equation" maxLength={240} defaultValue="Fe + O2 -> Fe2O3" required
        description="Use capitalised element symbols. Separate compounds with + and use → or -> between reactants and products. Neutral compounds and bracketed groups are supported." />
      <Button type="submit">Balance equation</Button>
    </form>
    <div aria-live="polite">
      {result && ('error' in result ? <p>{result.error}</p> : <section>
        <h2>Balanced equation</h2><p>{result.equation}</p>
      </section>)}
    </div>
  </>;
}
