import assert from 'node:assert/strict';
import test from 'node:test';
import { paintLegacyBoard, readLegacyBoard } from '../preview/src/features/flashcards/legacy-board.ts';

test('legacy board preserves order, shape styles and labels while excluding malformed or external elements', () => {
  const raw = { shapes: [
    { id: 'axes', t: 'line', x1: 20, y1: 100, x2: 80, y2: 100, h2: true, color: '#2563eb', dash: 'dashed' },
    { id: 'label', t: 'text', x: 25, y: 30, text: '<Demand>', color: 'url(https://other.example.test/)' },
    { id: 'curve', t: 'curve', x1: 10, y1: 20, x2: 100, y2: 40 },
    { id: 'image', t: 'image', src: 'https://other.example.test/image.png' },
    { id: 'invalid-size', t: 'oval', x: 0, y: 0, w: 30, h: -1 }
  ] };
  const before = structuredClone(raw);
  const result = readLegacyBoard(raw);
  assert.deepEqual(result.shapes.map(shape => shape.kind), ['stroke', 'text', 'stroke']);
  assert.equal(result.skipped, 2);
  assert.deepEqual(result.labels, ['<Demand>']);
  assert.equal(result.shapes[1].color, '#1f2937');
  assert.deepEqual(result.shapes[2].control, [50, 52.5]);
  assert.deepEqual(raw, before);
  assert.equal(readLegacyBoard({ shapes: null }), null);
});

test('painting restores box, axis, curved line and arrow geometry on the original canvas size', () => {
  const commands = [];
  const ctx = new Proxy({}, {
    get: (_, method) => (...args) => { commands.push([method, ...args]); }
  });
  const board = readLegacyBoard({ shapes: [
    { t: 'rect', x: 2, y: 3, w: 20, h: 5, fill: 1 },
    { t: 'elbow', x1: 0, y1: 10, x2: 30, y2: 40, h2: true },
    { t: 'curve', x1: 10, y1: 20, x2: 40, y2: 40, cx: 28, cy: 12 },
    { t: 'pen', pts: [[1, 2], [3, 5]] },
    { t: 'text', x: 120, y: 100, text: 'Saved label' }
  ] });
  paintLegacyBoard(ctx, board);
  assert.deepEqual(commands[0], ['fillRect', 0, 0, 1000, 640]);
  assert.ok(commands.some(command => command[0] === 'roundRect' && command[1] === 2));
  assert.ok(commands.some(command => command[0] === 'lineTo' && command[1] === 30 && command[2] === 10));
  assert.ok(commands.some(command => command[0] === 'quadraticCurveTo' && command[1] === 28 && command[4] === 40));
  assert.ok(commands.some(command => command[0] === 'lineTo' && command[1] === 3 && command[2] === 5));
  assert.ok(commands.some(command => command[0] === 'fillText' && command[1] === 'Saved label'));
  assert.equal(commands.filter(command => command[0] === 'fill').length, 2);
});
