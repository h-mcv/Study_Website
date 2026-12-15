import { NativeButton } from '../../ui/native-controls';
export function TimelineOrder({ items, order, change,adaptive=false }: {
  items: readonly string[]; order: readonly number[]; change: (order: number[]) => void; adaptive?:boolean;
}) {
  function move(position: number, step: number) {
    const next = order.slice();
    const target = position + step;
    [next[position], next[target]] = [next[target]!, next[position]!];
    change(next);
  }
  return (
    <ol className={adaptive?"fc-adaptive-timeline":"timeline-order"} aria-label="Timeline order">
      {order.map((item, position) => (
        <li key={item} className={adaptive?"fc-adaptive-timeline-row":undefined}>
          {adaptive?<><span className="fc-adaptive-timeline-number" aria-hidden="true">{position+1}</span><strong>{items[item]}</strong></>:<span>{items[item]}</span>}
          <div className={adaptive?"fc-adaptive-timeline-buttons":"study-actions"}>
            <NativeButton type="button" className={adaptive?"button ghost":undefined} disabled={position === 0} onClick={() => move(position, -1)} aria-label={`Move ${items[item]} up`}>↑</NativeButton>
            <NativeButton type="button" className={adaptive?"button ghost":undefined} disabled={position === order.length - 1} onClick={() => move(position, 1)}
              aria-label={`Move ${items[item]} down`}>↓</NativeButton>
          </div>
        </li>
      ))}
    </ol>
  );
}
