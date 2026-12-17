import { useEffect, useMemo, useRef, useState } from 'react';
import { boardSize, paintLegacyBoard, readLegacyBoard } from './legacy-board.ts';

export function LegacyBoardPreview({ board, size=boardSize, grid=0, notebookPaper=false }: { board: unknown; size?:{width:number;height:number};grid?:number; notebookPaper?:boolean }) {
  const parsed = useMemo(() => readLegacyBoard(board), [board]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [unreadable, setUnreadable] = useState(0);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !parsed) return;
    paintLegacyBoard(ctx, parsed, new Map(), size, grid, notebookPaper);
    const urls = new Set(parsed.shapes.flatMap(shape => shape.kind === 'image' ? [shape.url] : []));
    let active = true;
    if (urls.size > 0) {
      void Promise.allSettled([...urls].map(async url => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return [url, image] as const;
      })).then(results => {
        if (!active) return;
        const images = new Map(results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []));
        paintLegacyBoard(ctx, parsed, images, size, grid, notebookPaper);
        setUnreadable(parsed.shapes.filter(shape => shape.kind === 'image' && !images.has(shape.url)).length);
      });
    } else setUnreadable(0);
    return () => { active = false; };
  }, [parsed,size,grid,notebookPaper]);

  if (!parsed) return <p>Open the existing flashcard player to view this drawing.</p>;
  const skipped = parsed.skipped + unreadable;
  return (
    <figure className={notebookPaper?'board-preview notebook-board-preview':'board-preview graph-board-preview'}>
      <canvas ref={canvas} width={size.width} height={size.height} role="img"
        aria-label="Saved drawing" aria-description={parsed.labels.length?parsed.labels.join('; '):undefined}
        style={{ maxWidth:'100%', height:'auto', ...(notebookPaper?{}:{
          display:'block', marginInline:'auto',
          width:'min(100%, '+size.width+'px, calc(var(--graph-preview-height, min(48vh, 420px)) * '+(size.width/size.height)+'))',
        }) }} />
      {skipped > 0 && (
        <figcaption>{skipped} saved {skipped === 1 ? 'element is' : 'elements are'} available in the existing player.</figcaption>
      )}
    </figure>
  );
}
