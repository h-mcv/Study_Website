function normalize(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function distance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + Number(a[i - 1] !== b[j - 1]));
    }
    previous = current;
  }
  return previous[b.length]!;
}

function closeAnswer(input: string, expected: string) {
  const a = normalize(input);
  const b = normalize(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  if (Math.min(a.length, b.length) >= 6 && (a.includes(b) || b.includes(a))) return true;
  const tolerance = b.length >= 9 ? 2 : 1;
  return b.length >= 4 && Math.abs(a.length - b.length) <= tolerance && distance(a, b) <= tolerance;
}

/** Match in deck order and consume each response once, as in the legacy card-type test. */
export function scoreList(items: readonly string[], answers: readonly string[], ordered: boolean) {
  const used = new Set<number>();
  const supplied = items.map((_, index) => answers[index] ?? '');
  return items.filter((expected, index) => {
    if (ordered) return closeAnswer(supplied[index] ?? '', expected);
    const match = supplied.findIndex((answer, position) => !used.has(position) && closeAnswer(answer, expected));
    if (match < 0) return false;
    used.add(match);
    return true;
  }).length;
}

export function scoreTimeline(order: readonly number[]) {
  return order.filter((position, index) => position === index).length;
}
