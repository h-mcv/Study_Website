import { NativeButton } from '../../ui/native-controls';
export function TimelineOrder({ items, order, change }: {
  items: readonly string[]; order: readonly number[]; change: (order: number[]) => void;
}) {
  function move(position: number, step: number) {
    const next = order.slice();
    const target = position + step;
    [next[position], next[target]] = [next[target]!, next[position]!];
    change(next);
  }
  return (
    <ol className="timeline-order" aria-label="Timeline order">
      {order.map((item, position) => (
        <li key={item}>
          <span>{items[item]}</span>
          <div className="study-actions">
            <NativeButton type="button" disabled={position === 0} onClick={() => move(position, -1)} aria-label={`Move ${items[item]} up`}>↑</NativeButton>
            <NativeButton type="button" disabled={position === order.length - 1} onClick={() => move(position, 1)}
              aria-label={`Move ${items[item]} down`}>↓</NativeButton>
          </div>
        </li>
      ))}
    </ol>
  );
}
