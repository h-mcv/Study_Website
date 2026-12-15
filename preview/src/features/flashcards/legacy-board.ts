import { isRecord } from '../../data/legacy-snapshot.ts';
import { legacyRasterUrl } from './legacy-raster.ts';

type Point = [number, number];
export type BoardAddition =
  | { id: string; t: 'pen'; pts: Point[]; color: string; sw: number }
  | { id: string; t: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; sw: number }
  | { id: string; t: 'text'; x: number; y: number; text: string; color: string; fs: number }
  | { id: string; t: 'image'; x: number; y: number; w: number; h: number; src: string };
type Style = { color: string; width: number; dash: 'solid' | 'dashed' | 'dotted' };
type BoxType = 'rect' | 'oval' | 'triangle' | 'rhombus' | 'blockarrow';
type Shape =
  | (Style & { kind: 'image'; at: Point; size: Point; url: string; text: string; font: number })
  | (Style & { kind: 'text'; at: Point; text: string; font: number })
  | (Style & { kind: 'box'; type: BoxType; at: Point; size: Point; fill: number; text: string; font: number })
  | (Style & { kind: 'stroke'; points: Point[]; control?: Point; startArrow?: boolean; endArrow?: boolean });

export type LegacyBoard = { shapes: Shape[]; labels: string[]; skipped: number };
export const boardSize = { width: 1000, height: 640 };

function coordinate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 100_000;
}

function point(x: unknown, y: unknown): Point | null {
  return coordinate(x) && coordinate(y) ? [x, y] : null;
}

function boxType(type: unknown): type is BoxType {
  return type === 'rect' || type === 'oval' || type === 'triangle' || type === 'rhombus' || type === 'blockarrow';
}

function parseShape(raw: unknown): Shape | null {
  if (!isRecord(raw)) return null;
  const color = typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : '#1f2937';
  const style: Style = {
    color,
    width: coordinate(raw.sw) && raw.sw > 0 ? Math.min(raw.sw, 32) : 3,
    dash: raw.dash === 'dashed' || raw.dash === 'dotted' ? raw.dash : 'solid'
  };
  const text = typeof raw.text === 'string' ? raw.text.slice(0, 1000) : '';
  const font = coordinate(raw.fs) && raw.fs > 0 ? Math.min(raw.fs, 96) : 20;
  if (raw.t === 'image') {
    const url = legacyRasterUrl(raw.src);
    const at = point(raw.x, raw.y);
    const size = point(raw.w, raw.h);
    return url && at && size && size[0] > 0 && size[1] > 0 ? { ...style, kind: 'image', url, at, size, text, font } : null;
  }
  if (raw.t === 'text' || boxType(raw.t)) {
    const at = point(raw.x, raw.y);
    if (!at) return null;
    if (raw.t === 'text') return { ...style, kind: 'text', at, text, font };
    const size = point(raw.w, raw.h);
    if (!size || size[0] <= 0 || size[1] <= 0) return null;
    return { ...style, kind: 'box', type: raw.t, at, size, text, font,
      fill: raw.fill === 2 ? 1 : raw.fill === 1 ? 0.2 : 0 };
  }
  if (raw.t === 'pen') {
    if (!Array.isArray(raw.pts) || !raw.pts.length || raw.pts.length > 10_000) return null;
    const points: Point[] = [];
    for (const pair of raw.pts as unknown[]) {
      const current = Array.isArray(pair) ? point(pair[0], pair[1]) : null;
      if (!current) return null;
      points.push(current);
    }
    return { ...style, kind: 'stroke', points };
  }
  if (raw.t === 'line' || raw.t === 'curve' || raw.t === 'elbow') {
    const from = point(raw.x1, raw.y1);
    const to = point(raw.x2, raw.y2);
    if (!from || !to) return null;
    const stroke = { ...style, kind: 'stroke' as const, startArrow: raw.h1 === true, endArrow: raw.h2 === true };
    if (raw.t === 'elbow') return { ...stroke, points: [from, raw.v ? [from[0], to[1]] : [to[0], from[1]], to] };
    if (raw.t === 'curve') {
      const control = point(raw.cx ?? (from[0] + to[0]) / 2 - (to[1] - from[1]) * 0.25,
        raw.cy ?? (from[1] + to[1]) / 2 + (to[0] - from[0]) * 0.25);
      return control ? { ...stroke, points: [from, to], control } : null;
    }
    return { ...stroke, points: [from, to] };
  }
  return null;
}

export function readLegacyBoard(raw: unknown): LegacyBoard | null {
  if (!isRecord(raw) || !Array.isArray(raw.shapes)) return null;
  const shapes: Shape[] = [];
  const labels: string[] = [];
  for (const shape of (raw.shapes as unknown[]).slice(0, 1000)) {
    const parsed = parseShape(shape);
    if (parsed) {
      shapes.push(parsed);
      if (parsed.kind !== 'stroke' && parsed.text.trim()) labels.push(parsed.text);
    }
  }
  return { shapes, labels, skipped: raw.shapes.length - shapes.length };
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]) {
  const [first, ...rest] = points;
  if (!first) return;
  ctx.moveTo(...first);
  for (const point of rest) ctx.lineTo(...point);
}

function drawBox(ctx: CanvasRenderingContext2D, shape: Extract<Shape, { kind: 'box' }>) {
  const [x, y] = shape.at;
  const [width, height] = shape.size;
  const right = x + width;
  const bottom = y + height;
  const middleX = x + width / 2;
  const middleY = y + height / 2;
  switch (shape.type) {
    case 'rect': ctx.roundRect(x, y, width, height, 3); break;
    case 'oval': ctx.ellipse(middleX, middleY, width / 2, height / 2, 0, 0, 2 * Math.PI); break;
    case 'rhombus': trace(ctx, [[middleX, y], [right, middleY], [middleX, bottom], [x, middleY]]); break;
    case 'triangle': trace(ctx, [[middleX, y], [right, bottom], [x, bottom]]); break;
    case 'blockarrow': {
      const neck = x + width * 0.6;
      const topShaft = y + height * 0.25;
      const bottomShaft = y + height * 0.75;
      trace(ctx, [[x, topShaft], [neck, topShaft], [neck, y], [right, middleY],
        [neck, bottom], [neck, bottomShaft], [x, bottomShaft]]);
      break;
    }
  }
  ctx.closePath();
  if (shape.fill > 0) {
    ctx.globalAlpha = shape.fill;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.stroke();
  drawLabel(ctx, shape.text, middleX, middleY, shape.font, 'center', shape.fill === 1 ? '#ffffff' : shape.color);
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: number,
  align: CanvasTextAlign, color: string) {
  if (!text) return;
  const lines = text.split('\n').slice(0, 40);
  ctx.fillStyle = color;
  ctx.font = font + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const top = y - (lines.length - 1) * font * 0.65;
  lines.forEach((line, index) => ctx.fillText(line, x, top + index * font * 1.3));
}

function drawArrow(ctx: CanvasRenderingContext2D, to: Point, from: Point | undefined, width: number) {
  if (!from || (to[0] === from[0] && to[1] === from[1])) return;
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const length = 10 + width * 2.6;
  const tip = (offset: number): Point =>
    [to[0] - length * Math.cos(angle + offset), to[1] - length * Math.sin(angle + offset)];
  ctx.beginPath();
  trace(ctx, [to, tip(0.42), tip(-0.42)]);
  ctx.closePath();
  ctx.fill();
}

export function paintLegacyBoard(
  ctx: CanvasRenderingContext2D, board: LegacyBoard, images: ReadonlyMap<string, HTMLImageElement> = new Map(),
  size: {width:number;height:number}=boardSize, grid=0, notebookPaper=false
) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size.width, size.height);
  if (notebookPaper && grid === -20) {
    ctx.fillStyle = '#d1d5db';
    for (let x = 1; x < size.width; x += 20) for (let y = 1; y < size.height; y += 20) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (Number.isFinite(grid) && grid >= 12 && grid <= 100) {
    if (notebookPaper) {
      // The original SVG pattern clips half of each stroke at its tile edge.
      const pattern = (step:number, color:string, width:number) => {
        ctx.fillStyle = color;
        for (let x = 0; x < size.width; x += step) ctx.fillRect(x, 0, width, size.height);
        for (let y = 0; y < size.height; y += step) ctx.fillRect(0, y, size.width, width);
      };
      pattern(grid, '#d7e2f0', .5);
      pattern(grid * 5, '#b8cce4', .65);
    } else {
      ctx.beginPath();
      ctx.strokeStyle = '#e3e7ed';
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      for (let x = grid; x < size.width; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, size.height); }
      for (let y = grid; y < size.height; y += grid) { ctx.moveTo(0, y); ctx.lineTo(size.width, y); }
      ctx.stroke();
    }
  }
  for (const shape of board.shapes) {
    ctx.beginPath();
    ctx.strokeStyle = ctx.fillStyle = shape.color;
    ctx.lineWidth = shape.width;
    ctx.lineCap = ctx.lineJoin = 'round';
    const width = shape.width;
    ctx.setLineDash(shape.dash === 'dashed' ? [width * 3.5, width * 2.5]
      : shape.dash === 'dotted' ? [0.1, width * 2.4] : []);
    if (shape.kind === 'image') {
      const image = images.get(shape.url);
      if (!image?.naturalWidth || !image.naturalHeight) continue;
      const [x, y] = shape.at;
      const [width, height] = shape.size;
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      const drawnWidth = image.naturalWidth * scale;
      const drawnHeight = image.naturalHeight * scale;
      ctx.drawImage(image, x + (width - drawnWidth) / 2, y + (height - drawnHeight) / 2, drawnWidth, drawnHeight);
      drawLabel(ctx, shape.text, x + width / 2, y + height / 2, shape.font, 'center', shape.color);
    } else if (shape.kind === 'box') {
      drawBox(ctx, shape);
    } else if (shape.kind === 'text') {
      const lines = shape.text.split('\n').length;
      drawLabel(ctx, shape.text, shape.at[0] + 7, shape.at[1] + (lines * shape.font * 1.3 + 8) / 2,
        shape.font, 'left', shape.color);
    } else {
      const first = shape.points[0];
      const last = shape.points.at(-1);
      if (!first || !last) continue;
      if (shape.control) {
        ctx.moveTo(...first);
        ctx.quadraticCurveTo(...shape.control, ...last);
      } else {
        trace(ctx, shape.points);
      }
      ctx.stroke();
      if (shape.startArrow) drawArrow(ctx, first, shape.control ?? shape.points.find(point =>
        point[0] !== first[0] || point[1] !== first[1]), width);
      if (shape.endArrow) {
        const previous = shape.points.at(-2);
        const tangent = previous && (previous[0] !== last[0] || previous[1] !== last[1]) ? previous : first;
        drawArrow(ctx, last, shape.control ?? tangent, width);
      }
    }
  }
}
