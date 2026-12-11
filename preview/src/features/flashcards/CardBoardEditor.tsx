import { NativeButton, NativeInput } from '../../ui/native-controls';
import { useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { boardSize, type BoardAddition } from './legacy-board.ts';
import { legacyRasterUrl } from './legacy-raster.ts';
import { LegacyBoardPreview } from './LegacyBoardPreview.tsx';

type Point = [number, number];
type Stroke = { pointer: number; points: Point[] };
const color = '#2356a8';

function boardPoint(event: PointerEvent, canvas: HTMLCanvasElement, size:typeof boardSize): Point {
  const rect = canvas.getBoundingClientRect();
  const axis = (value: number, start: number, span: number, size: number) =>
    Math.round(Math.max(0, Math.min(1, (value - start) / Math.max(1, span))) * size);
  return [axis(event.clientX, rect.left, rect.width, size.width),
    axis(event.clientY, rect.top, rect.height, size.height)];
}

export function CardBoardEditor({ board, additions, change, size=boardSize, grid=0, legend='Model drawing', allowImages=true }: {
  board: unknown; additions: BoardAddition[]; change: Dispatch<SetStateAction<BoardAddition[]>>; size?:typeof boardSize; grid?:number; legend?:string; allowImages?:boolean;
}) {
  const stroke = useRef<Stroke | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const fileVersion = useRef(0);
  const [ink, setInk] = useState<Point[]>([]);
  const [label, setLabel] = useState('');
  const [message, setMessage] = useState('');
  const stored = isRecord(board) && Array.isArray(board.shapes) ? board.shapes : [];

  function append(...shapes: BoardAddition[]) {
    change(previous => stored.length + previous.length + shapes.length <= 1000 ? [...previous, ...shapes] : previous);
  }

  function line(a: Point, b: Point): BoardAddition {
    return { id: crypto.randomUUID(), t: 'line', x1: a[0], y1: a[1], x2: b[0], y2: b[1], color, sw: 4 };
  }

  async function addImage(file: File) {
    const version = ++fileVersion.current;
    setMessage('');
    if (file.size > 1_000_000) {
      setMessage('Choose an image up to 1 MB.');
      return;
    }
    const reader = new FileReader();
    const raw = await new Promise(resolve => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    if (version !== fileVersion.current) return;
    const url = legacyRasterUrl(raw);
    if (!url) { setMessage('Choose a valid PNG, JPEG, GIF or WebP image.'); return; }
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (version !== fileVersion.current) return;
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 12_000_000) {
        setMessage('Choose an image with smaller dimensions.');
        return;
      }
      const scale = Math.min(1, size.width*.8 / image.naturalWidth, size.height*.75 / image.naturalHeight);
      append({ id: crypto.randomUUID(), t: 'image', src: url, x: 65, y: 65,
        w: Math.max(1, Math.round(image.naturalWidth * scale)), h: Math.max(1, Math.round(image.naturalHeight * scale)) });
    } catch { setMessage('The image could not be decoded.'); }
  }

  const preview = { shapes: [...stored, ...additions, ...(ink.length ? [{ id: 'preview-ink', t: 'pen', pts: ink, color, sw: 4 }] : [])] };
  return (
    <fieldset className="card-board-editor">
      <legend>{legend}</legend>
      <div className="editable-drawing" ref={surface}
        onPointerDown={event => {
          if (!(event.target instanceof HTMLCanvasElement) || event.button !== 0 || !event.isPrimary) return;
          const point = boardPoint(event, event.target, size);
          event.currentTarget.setPointerCapture(event.pointerId);
          stroke.current = { pointer: event.pointerId, points: [point] };
          setInk([point]);
        }}
        onPointerMove={event => {
          const active = stroke.current;
          const canvas = surface.current?.querySelector('canvas');
          if (!active || active.pointer !== event.pointerId || !canvas || active.points.length >= 1000) return;
          active.points.push(boardPoint(event, canvas, size));
          setInk(active.points.slice());
        }}
        onPointerUp={event => {
          const active = stroke.current;
          if (!active || active.pointer !== event.pointerId) return;
          stroke.current = null;
          setInk([]);
          if (active.points.length > 1) append({ id: crypto.randomUUID(), t: 'pen', pts: active.points, color, sw: 4 });
        }}
        onPointerCancel={() => { stroke.current = null; setInk([]); }}>
        <LegacyBoardPreview board={preview} size={size} grid={grid} />
      </div>
      <div className="study-actions">
        <NativeButton type="button" onClick={() => append(line([size.width*.11, size.height*.8], [size.width*.92, size.height*.8]), line([size.width*.11, size.height*.8], [size.width*.11, size.height*.1]))}>Add axes</NativeButton>
        <label>Drawing label<NativeInput value={label} maxLength={100} onChange={event => setLabel(event.currentTarget.value)} /></label>
        <NativeButton type="button" disabled={!label.trim()} onClick={() => {
          append({ id: crypto.randomUUID(), t: 'text', x: 145, y: 90 + additions.length * 22, text: label.trim(), color, fs: 24 });
          setLabel('');
        }}>Add label</NativeButton>
        <NativeButton type="button" disabled={!additions.length} onClick={() => change(additions.slice(0, -1))}>Undo addition</NativeButton>
      </div>
      {allowImages&&<label>Add drawing image<NativeInput type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void addImage(file);
      }} /></label>}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
