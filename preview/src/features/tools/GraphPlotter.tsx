import { useEffect, useRef, useState, type FormEvent } from 'react';
import { expression, format } from '../../../../study-prep/math.js';
import { drawPlot } from '../../../../study-prep/plots.js';
import { Button, TextInput } from '../../ui/controls';
import '../../ui/tokens.css';

const axes = [['xmin', 'Minimum x', -5], ['xmax', 'Maximum x', 5], ['ymin', 'Minimum y', -10], ['ymax', 'Maximum y', 20]] as const;
type Bounds = { xmin: number; xmax: number; ymin: number; ymax: number };
type Plot = Bounds & { fn: (x: number) => number; label: string };

export function GraphPlotter() {
  const [plot, setPlot] = useState<Plot | null>(null);
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvas.current && plot) drawPlot(canvas.current, { ...plot, series: [plot.fn] });
  }, [plot]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const label = String(form.get('expression') ?? '').trim();
    const bounds: Bounds = {
      xmin: Number(form.get('xmin')), xmax: Number(form.get('xmax')),
      ymin: Number(form.get('ymin')), ymax: Number(form.get('ymax'))
    };
    try {
      if (Object.values(bounds).some(value => !Number.isFinite(value) || Math.abs(value) > 1e8)
        || bounds.xmin >= bounds.xmax || bounds.ymin >= bounds.ymax) {
        throw new Error('Use increasing x and y bounds within ±100 million.');
      }
      setPlot({ ...bounds, label, fn: expression(label) });
      setError('');
    } catch (reason) {
      setPlot(null);
      setError(reason instanceof Error ? reason.message : 'Check the function and bounds.');
    }
  }

  return (
    <>
      <h1>Graph plotter</h1>
      <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={submit} onChange={() => { setPlot(null); setError(''); }}>
        <TextInput label="Function of x" name="expression" defaultValue="x^2-3x+2" maxLength={200} required
          description="Use radians for trigonometry. Try sin(x), 2x, sqrt(x) or 1/x." />
        <div className="planner-fields">{axes.map(([key, title, initial]) => (
          <TextInput key={key} label={title} name={key} type="number" step="any" defaultValue={initial} required />
        ))}</div>
        <Button type="submit">Plot function</Button>
      </form>
      {error && <p role="status">{error}</p>}
      {plot && (
        <section>
          <h2>f(x) = {plot.label}</h2>
          <canvas className="graph-plot" ref={canvas} width={760} height={420} role="img" aria-label="Graph of f(x)" />
          <table className="matrix-result">
            <caption>Sample values</caption>
            <thead><tr><th scope="col">x</th><th scope="col">f(x)</th></tr></thead>
            <tbody>{[0, 0.25, 0.5, 0.75, 1].map(fraction => {
              const x = plot.xmin + (plot.xmax - plot.xmin) * fraction;
              return <tr key={fraction}><td>{format(x)}</td><td>{format(plot.fn(x))}</td></tr>;
            })}</tbody>
          </table>
        </section>
      )}
    </>
  );
}
