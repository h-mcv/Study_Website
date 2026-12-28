/** Native port of the established SEC geometry detector. Keep rollback code
 * separate, and validate data at the PDF.js boundary before using its operators. */
type Point=[number,number];
type Matrix=[number,number,number,number,number,number];
type Rect={x0:number;y0:number;x1:number;y1:number};
type AnswerRect=Rect&{indent?:number;rowH?:number|null};
type Edge={a1:number;a2:number;p:number;wd:number;dashed?:boolean};
type TextRect={x:number;y:number;w:number;h:number;str:string;size?:number};
type TextLine={left:number;right:number;top:number;bottom:number;cy:number;chars:number;text:string};
type Geometry={H:Edge[];V:Edge[];images:Rect[];curves:Rect[];smallShapes:Rect[];diags:Rect[];icons:Rect[]};
type FrameContext={textRects:TextRect[];images:Rect[];curves:Rect[];pageW:number;pageH:number;H:Edge[];V:Edge[];diags:Rect[];frames:Rect[]};
type FrameResult={kind:'reject'}|{kind:'container';drawing?:boolean}|{kind:'check';box:Rect}|{kind:'composite';kids:Rect[]}|{kind:'text';boxes:AnswerRect[];empty:boolean;field:boolean;drawBox:Rect|null};
type Viewport={width:number;height:number;scale:number;transform:Matrix;convertToViewportPoint(x:number,y:number):unknown};
type PdfGeometryPage={getViewport(input:{scale:number}):unknown;getOperatorList():Promise<unknown>;getTextContent():Promise<unknown>};
type Operators=Readonly<Record<string,number>>;
type Path={rect:Rect}|{pts:Point[];closed:boolean;curveBox:Rect|null};
type PathStroke=Extract<Path,{pts:Point[]}>;
export type DetectedPaperField=Readonly<{type:'text'|'checkbox';page:string;x:number;y:number;w:number;h:number;ind?:number;lh?:number}>;
type MutableField={-readonly [K in keyof DetectedPaperField]:DetectedPaperField[K]};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
function numbers(v:unknown,limit=24000):number[]{
 if(!Array.isArray(v)&&!(ArrayBuffer.isView(v)&&!(v instanceof DataView)))throw Error('Unsupported PDF path.');
 const input=v as ArrayLike<unknown>;
 if(input.length>limit)throw Error('Page path is too complex.');
 const values=Array.from(input);
 if(!values.every(finite))throw Error('Invalid PDF coordinate.');
 return values;
}
function matrix(v:unknown):Matrix{
 const values=numbers(v,6);if(values.length!==6)throw Error('Invalid PDF transform.');
 return [values[0]!,values[1]!,values[2]!,values[3]!,values[4]!,values[5]!];
}
function point(v:unknown):Point{
 const values=numbers(v,2);if(values.length!==2)throw Error('Invalid viewport point.');
 return [values[0]!,values[1]!];
}
function pagePort(value:unknown):PdfGeometryPage{
 if(!record(value)||typeof value.getViewport!=='function'||typeof value.getOperatorList!=='function'||typeof value.getTextContent!=='function')throw Error('PDF detection is unavailable.');
 return value as unknown as PdfGeometryPage;
}
function viewportPort(value:unknown):Viewport{
 if(!record(value)||!finite(value.width)||!finite(value.height)||!finite(value.scale)||value.scale<=0||value.width<1||value.height<1||value.width>20000||value.height>20000||typeof value.convertToViewportPoint!=='function')throw Error('Unsupported PDF page dimensions.');
 const convert=value.convertToViewportPoint;
 return {width:value.width,height:value.height,scale:value.scale,transform:matrix(value.transform),convertToViewportPoint:(x,y)=>convert.call(value,x,y)};
}
const round2 = (x:number) => Math.round(x * 100) / 100;
function normalizeOperatorList(raw:unknown, OPS:Operators) {
    if (!record(raw) || !Array.isArray(raw.fnArray) || !Array.isArray(raw.argsArray) ||
        raw.fnArray.length !== raw.argsArray.length || raw.fnArray.length > 25000) throw Error('Unsupported or overly complex PDF operator list.');
    const fnArray:number[] = [], argsArray:unknown[] = [];
    let coordinateCount = 0;
    const push = (fn:number, args:unknown) => { fnArray.push(fn); argsArray.push(args); };
    const paintOps = new Set([OPS.stroke, OPS.closeStroke, OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke, OPS.endPath].filter(finite));
    for (let i = 0; i < raw.fnArray.length; i++) {
        const fn:unknown=raw.fnArray[i], args:unknown=raw.argsArray[i];
        if (!finite(fn)||!Number.isInteger(fn)) throw Error('Invalid PDF operator.');
        if (fn !== OPS.constructPath) { push(fn, args); continue; }
        if (!Array.isArray(args)) throw Error('Unsupported PDF path.');
        if (typeof args[0] !== 'number') {
            const ops=numbers(args[0],12000),coords=numbers(args[1]);
            if(ops.some(op=>!Number.isInteger(op)))throw Error('Unsupported PDF path.');
            coordinateCount += coords.length;
            if (coordinateCount > 180000) throw Error('Page path is too complex.');
            push(fn, [ops,coords]); continue;
        }
        const paint = args[0];
        if (!paintOps.has(paint)) throw Error('Unsupported PDF paint operation.');
        const group:unknown=args[1];
        const packedValue=Array.isArray(group)?group[0]:null;
        if (packedValue == null) { push(paint, []); continue; }
        const packed=numbers(packedValue);
        coordinateCount += packed.length;
        if (coordinateCount > 180000) throw Error('Page paths are too complex.');
        const ops:number[] = [], coords:number[] = [];
        for (let j = 0; j < packed.length;) {
            const op = packed[j++]!;
            const n = op === 0 || op === 1 ? 2 : op === 2 ? 6 : op === 3 ? 4 : op === 4 ? 0 : -1;
            if (n < 0 || j + n > packed.length) throw Error('Unsupported packed PDF path.');
            const translated = [OPS.moveTo, OPS.lineTo, OPS.curveTo, OPS.curveTo2, OPS.closePath][op];
            if (!finite(translated)||!Number.isInteger(translated)) throw Error('Unsupported PDF drawing vocabulary.');
            ops.push(translated);
            for (let k = 0; k < n; k++) coords.push(packed[j++]!);
        }
        if (ops.length) push(fn, [ops, coords]);
        push(paint, []);
    }
    return { fnArray, argsArray };
}
function examPaperMulMatrix(m1:Matrix, m2:Matrix):Matrix {
    const [a, b, c, d, e, f] = m1;
    const [g, h, i, j, k, l] = m2;
    return [
        a * g + c * h, b * g + d * h,
        a * i + c * j, b * i + d * j,
        a * k + c * l + e, b * k + d * l + f
    ];
}

// =====================================================================================
// Answer-area detection
//
// How the real papers are built (checked against ~45 SEC papers, JC + LC):
//   * Boxes are NOT "rectangle" shapes with a visible border. Word/InDesign export draws
//     each border as a separate 0.48pt-thick *filled* hairline rectangle, or as stroked
//     line segments. At our render scale that is ~0.7px -- so any "ignore shapes <= 1px"
//     rule throws away almost every border in the file.
//   * Graph-paper answer areas (all of LC/JC Maths + Applied Maths) are 100+ separate
//     light grid lines inside one darker outer frame -- the old tick-box rule read every
//     17px grid cell as a checkbox, and the old "2+ vertical lines = table" rule rejected
//     the grid itself.
//   * Economics/Biology/Science/Spanish boxes are a frame with row dividers and printed
//     labels INSIDE ("Justify:", "1.", "Reason:", "(lines 1-10)", "p = ____"). The old
//     "any text inside = not an answer box" rule rejected all of them.
//   * Some frames contain the question itself above the blank space. The usable answer
//     area is the biggest text-free gap inside the frame, not the frame.
//   * Content can sit inside Form XObjects (paintFormXObjectBegin/End) whose matrix has to
//     be applied, and "clip" paths must never be treated as drawn shapes.
//
// Pipeline: (1) read ink geometry as horizontal/vertical edges in screen px,
// (2) rebuild closed frames from those edges, (3) classify each frame using the printed
// text/images/curves inside it, (4) fall back to open ruled lines and "____" blanks.
// Everything is generic -- no per-paper knowledge. Every result is an ordinary,
// movable/resizable/deletable box, so a wrong guess stays a minor inconvenience.
// =====================================================================================

// PDF.js reports colours as "#rrggbb"; older builds as three 0-255 numbers.
function whiteInk(args:unknown) {
    if (!Array.isArray(args) && !ArrayBuffer.isView(args)) return false;
    const a = args as ArrayLike<unknown>;
    if (typeof a[0] === 'string') return /^#f[a-f]f[a-f]f[a-f]$/i.test(a[0]);
    return a.length >= 3 && [a[0], a[1], a[2]].every(v => finite(v) && v >= 250);
}

async function examPaperReadPageGeometry(page:PdfGeometryPage, viewport:Viewport, OPS:Operators):Promise<Geometry> {
    const { fnArray, argsArray } = normalizeOperatorList(await page.getOperatorList(), OPS);

    let ctm:Matrix = [1, 0, 0, 1, 0, 0];
    let dashed = false;
    let lineW = 1;
    // White ink cannot be seen: word processors paint it behind text and between table cells.
    let fillWhite = false, strokeWhite = false;
    const stack:{ctm:Matrix;dashed:boolean;lineW:number;fillWhite:boolean;strokeWhite:boolean}[] = [];
    const save = () => stack.push({ ctm: [...ctm], dashed, lineW, fillWhite, strokeWhite });
    const restore = () => { const s = stack.pop(); if (s) ({ ctm, dashed, lineW, fillWhite, strokeWhite } = s); };
    const rawH:Edge[] = [], rawV:Edge[] = [], images:Rect[] = [], curves:Rect[] = [], smallShapes:Rect[] = [], diags:Rect[] = [], icons:Rect[] = [];
    let path:Path[] = [];
    let cur:PathStroke|null = null;
    const whiteAreas:Rect[] = [];

    const dev = (x:number, y:number):Point => {
        const ux = ctm[0] * x + ctm[2] * y + ctm[4];
        const uy = ctm[1] * x + ctm[3] * y + ctm[5];
        return point(viewport.convertToViewportPoint(ux, uy));
    };
    const bboxOf = (pts:readonly Point[]):Rect => {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
        return { x0, y0, x1, y1 };
    };
    const strokeW = () => Math.max(0.3, lineW * Math.hypot(ctm[0], ctm[1]) * viewport.scale);
    const addSeg = (p:Point, q:Point, wd:number) => {
        const dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]);
        if (dy < 1.3 && dx >= 4) rawH.push({ a1: Math.min(p[0], q[0]), a2: Math.max(p[0], q[0]), p: (p[1] + q[1]) / 2, dashed, wd });
        else if (dx < 1.3 && dy >= 4) rawV.push({ a1: Math.min(p[1], q[1]), a2: Math.max(p[1], q[1]), p: (p[0] + q[0]) / 2, dashed, wd });
        else if (dx >= 6 && dy >= 6) diags.push({ x0: Math.min(p[0], q[0]), y0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]), y1: Math.max(p[1], q[1]) });  // sloped line = graph/diagram ink
    };
    const addRect = (r:Rect, stroke:boolean) => {
        const w = r.x1 - r.x0, h = r.y1 - r.y0;
        const mid = (r.y0 + r.y1) / 2, midx = (r.x0 + r.x1) / 2;
        if (h < 2.6 && w >= 4) { rawH.push({ a1: r.x0, a2: r.x1, p: mid, dashed, wd: Math.max(0.3, h) }); return; }   // hairline fill == a line
        if (w < 2.6 && h >= 4) { rawV.push({ a1: r.y0, a2: r.y1, p: midx, dashed, wd: Math.max(0.3, w) }); return; }
        if (!stroke) return;                                                                  // big filled rect = shading, not a frame
        const wd = strokeW();
        rawH.push({ a1: r.x0, a2: r.x1, p: r.y0, dashed, wd }); rawH.push({ a1: r.x0, a2: r.x1, p: r.y1, dashed, wd });
        rawV.push({ a1: r.y0, a2: r.y1, p: r.x0, dashed, wd }); rawV.push({ a1: r.y0, a2: r.y1, p: r.x1, dashed, wd });
    };
    // A filled upright rectangle drawn as a polygon is shading or a hairline, not four borders.
    const upright = (pts:readonly Point[]) => (pts.length === 4 || pts.length === 5) &&
        pts.every((p, i) => { const q = pts[(i + 1) % pts.length]!; return Math.abs(p[0] - q[0]) < .5 || Math.abs(p[1] - q[1]) < .5; });
    const paint = (fill:boolean, stroke:boolean) => {
        fill = fill && !fillWhite; stroke = stroke && !strokeWhite;
        if (!fill && !stroke) {
            if (fillWhite && whiteAreas.length < 400) for (const sp of path) {
                const b = 'rect' in sp ? sp.rect : sp.pts.length >= 3 ? bboxOf(sp.pts) : null;
                if (b && b.x1 - b.x0 >= 30 && b.y1 - b.y0 >= 30) whiteAreas.push(b);
            }
            path = []; cur = null; return;
        }
        // A border can be one *filled* path: an outer rectangle plus a slightly smaller inner
        // outline (even-odd hole). Treat the outer bbox as a stroked rectangle.
        if (path.length > 512) throw Error('Page path is too complex.');
        const ringed = new Set();
        if (fill && path.length >= 2) {
            const boxes = path.map(sp => 'rect' in sp ? sp.rect : (sp.pts.length >= 3 ? bboxOf(sp.pts) : null));
            for (let a = 0; a < path.length; a++) {
                const A = boxes[a];
                if (!A || A.x1 - A.x0 < 12 || A.y1 - A.y0 < 12) continue;
                for (let b = 0; b < path.length; b++) {
                    const B = boxes[b];
                    if (a === b || !B || ringed.has(b)) continue;
                    const ins = Math.min(B.x0 - A.x0, A.x1 - B.x1, B.y0 - A.y0, A.y1 - B.y1);
                    const out = Math.max(B.x0 - A.x0, A.x1 - B.x1, B.y0 - A.y0, A.y1 - B.y1);
                    if (ins >= -0.3 && out <= 3.2) { ringed.add(a); ringed.add(b); addRect(A, true); rawH.slice(-2).forEach(e => e.wd = 1.3); rawV.slice(-2).forEach(e => e.wd = 1.3); break; }
                }
            }
        }
        for (let si = 0; si < path.length; si++) {
            const sp = path[si]!;
            if (ringed.has(si)) continue;
            if ('rect' in sp) { addRect(sp.rect, stroke); continue; }
            const pts = sp.pts;
            if (!stroke && !sp.curveBox && upright(pts)) {
                const b = bboxOf(pts), bw = b.x1 - b.x0, bh = b.y1 - b.y0;
                // heavy table borders are filled bars a few points thick
                if (bh >= 2.6 && bh < 8 && bw > bh * 6) rawH.push({ a1: b.x0, a2: b.x1, p: (b.y0 + b.y1) / 2, dashed, wd: bh });
                else if (bw >= 2.6 && bw < 8 && bh > bw * 6) rawV.push({ a1: b.y0, a2: b.y1, p: (b.x0 + b.x1) / 2, dashed, wd: bw });
                else addRect(b, false);
                continue;
            }
            if (sp.curveBox && (sp.curveBox.x1 - sp.curveBox.x0 >= 6 || sp.curveBox.y1 - sp.curveBox.y0 >= 6)) curves.push(sp.curveBox);
            // rounded-corner tick boxes: a small closed outline made of lines + curves
            if (sp.curveBox && sp.closed && stroke && !fill) {
                const bb = bboxOf(pts), bw = bb.x1 - bb.x0, bh = bb.y1 - bb.y0;
                const along = (i:number, axis:0|1, edge:number, length:number) => {
                    const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
                    return Math.abs(p[axis] - edge) < 1.2 && Math.abs(q[axis] - edge) < 1.2 && Math.abs(p[1 - axis]! - q[1 - axis]!) >= length * .3;
                };
                const sides = [[0, bb.x0, bh], [0, bb.x1, bh], [1, bb.y0, bw], [1, bb.y1, bw]] as const;
                const straight = sides.filter(([axis, edge, length]) => pts.some((_, i) => along(i, axis, edge, length))).length;
                if (straight >= 3 && bw >= 10 && bh >= 10 && bw <= 58 && bh <= 58 && Math.max(bw, bh) / Math.min(bw, bh) <= 1.9) smallShapes.push(bb);
            }
            const swd = stroke ? strokeW() : 1.2;
            for (let i = 1; i < pts.length; i++) addSeg(pts[i - 1]!, pts[i]!, swd);
            if (sp.closed && pts.length > 2) addSeg(pts[pts.length - 1]!, pts[0]!, swd);
        }
        path = []; cur = null;
    };
    const pushImage = (stencil:boolean) => {
        const c = [dev(0, 0), dev(1, 0), dev(1, 1), dev(0, 1)];
        const b = bboxOf(c);
        // a stencil laid exactly over a white box is that box's shadow or fill, not a picture
        if (stencil && whiteAreas.some(w => Math.abs(w.x0 - b.x0) < 2 && Math.abs(w.y0 - b.y0) < 2 && Math.abs(w.x1 - b.x1) < 2 && Math.abs(w.y1 - b.y1) < 2)) return;
        // pictures only: very thin strips are line/shadow graphics, not artwork
        if (b.x1 - b.x0 >= 30 && b.y1 - b.y0 >= 30) images.push(b);
        // a small square picture may be a printed tick box
        const w = b.x1 - b.x0, h = b.y1 - b.y0;
        if (w >= 17 && w <= 42 && h >= 17 && h <= 42 && Math.max(w, h) <= Math.min(w, h) * 1.2) icons.push(b);
    };

    for (let i = 0; i < fnArray.length; i++) {
        const fn = fnArray[i], args = argsArray[i];
        switch (fn) {
            case OPS.save: save(); break;
            case OPS.restore: restore(); break;
            case OPS.setFillRGBColor: fillWhite = whiteInk(args); break;
            case OPS.setStrokeRGBColor: strokeWhite = whiteInk(args); break;
            case OPS.setFillColorN: fillWhite = false; break;
            case OPS.setStrokeColorN: strokeWhite = false; break;
            case OPS.setLineWidth: {const widths=numbers(args,1);if(widths.length!==1)throw Error('Invalid PDF line width.');lineW=widths[0]!;break;}
            case OPS.transform: ctm = examPaperMulMatrix(ctm, matrix(args)); break;
            // Form XObjects carry their own matrix; pdf.js applies it as save+transform.
            case OPS.paintFormXObjectBegin:
                save();
                if (Array.isArray(args)&&args[0]) ctm = examPaperMulMatrix(ctm, matrix(args[0]));
                break;
            case OPS.paintFormXObjectEnd: restore(); break;
            case OPS.setDash: dashed = Array.isArray(args)&&args[0]!=null&&numbers(args[0]).length>0; break;
            case OPS.paintImageXObject: case OPS.paintInlineImageXObject:
            case OPS.paintImageXObjectRepeat:
            case OPS.paintJpegXObject: pushImage(false); break;
            case OPS.paintImageMaskXObject: pushImage(true); break;
            case OPS.constructPath: {
                if(!Array.isArray(args))throw Error('Unsupported PDF path.');
                const ops=numbers(args[0],12000),coords=numbers(args[1]);
                const coordinate=(i:number)=>{const v=coords[i];if(v===undefined)throw Error('Incomplete PDF path.');return v;};
                let ci = 0;
                for (const op of ops) {
                    if (op === OPS.moveTo) {
                        cur = { pts: [dev(coordinate(ci), coordinate(ci + 1))], closed: false, curveBox: null };
                        ci += 2; path.push(cur);
                    } else if (op === OPS.lineTo) {
                        if (!cur) { cur = { pts: [], closed: false, curveBox: null }; path.push(cur); }
                        cur.pts.push(dev(coordinate(ci), coordinate(ci + 1))); ci += 2;
                    } else if (op === OPS.curveTo || op === OPS.curveTo2 || op === OPS.curveTo3) {
                        const n = op === OPS.curveTo ? 3 : 2;
                        if (!cur) { cur = { pts: [], closed: false, curveBox: null }; path.push(cur); }
                        const cp:Point[] = [];
                        for (let k = 0; k < n; k++) cp.push(dev(coordinate(ci + 2 * k), coordinate(ci + 2 * k + 1)));
                        ci += 2 * n;
                        const all = cur.pts.slice(-1).concat(cp);
                        const b = bboxOf(all);
                        cur.curveBox = cur.curveBox ? bboxOf([[cur.curveBox.x0, cur.curveBox.y0], [cur.curveBox.x1, cur.curveBox.y1], [b.x0, b.y0], [b.x1, b.y1]]) : b;
                        cur.pts.push(cp[cp.length - 1]!);
                    } else if (op === OPS.closePath) {
                        if (cur) cur.closed = true;
                    } else if (op === OPS.rectangle) {
                        const x = coordinate(ci), y = coordinate(ci + 1), w = coordinate(ci + 2), h = coordinate(ci + 3);
                        ci += 4;
                        const b = bboxOf([dev(x, y), dev(x + w, y), dev(x + w, y + h), dev(x, y + h)]);
                        path.push({ rect: b });
                        cur = null;
                    }
                }
                break;
            }
            case OPS.stroke: case OPS.closeStroke: paint(false, true); break;
            case OPS.fill: case OPS.eoFill: paint(true, false); break;
            case OPS.fillStroke: case OPS.eoFillStroke:
            case OPS.closeFillStroke: case OPS.closeEOFillStroke: paint(true, true); break;
            // clip / endPath: the path was only a clipping region -- never ink.
            case OPS.endPath: case OPS.clip: case OPS.eoClip: path = []; cur = null; break;
            default: break;
        }
    }
    return {
        H: examPaperMergeEdges(rawH, 6),
        V: examPaperMergeEdges(rawV, 6),
        images, curves, smallShapes, diags, icons
    };
}

// Collapses duplicate / abutting hairlines (PDFs love drawing each border twice) into
// single long edges: same position (+-1.6px) and overlapping or touching spans.
function examPaperMergeEdges(edges:Edge[], minLen:number):Edge[] {
    const sorted = edges.slice().sort((a, b) => a.p - b.p);
    const out:{a1:number;a2:number;psum:number;pw:number;wd:number}[] = [];
    let i = 0;
    while (i < sorted.length) {
        let j = i;
        const base = sorted[i]!.p;
        while (j < sorted.length && sorted[j]!.p - base <= 1.6) j++;
        const group = sorted.slice(i, j).sort((a, b) => a.a1 - b.a1);
        let c:typeof out[number]|null = null;
        for (const e of group) {
            if (c && e.a1 <= c.a2 + 2.5) {
                c.a2 = Math.max(c.a2, e.a2);
                c.psum += e.p * (e.a2 - e.a1 + 1); c.pw += (e.a2 - e.a1 + 1); c.wd = Math.max(c.wd, e.wd || 1);
            } else {
                if (c) out.push(c);
                c = { a1: e.a1, a2: e.a2, psum: e.p * (e.a2 - e.a1 + 1), pw: (e.a2 - e.a1 + 1), wd: e.wd || 1 };
            }
        }
        if (c) out.push(c);
        i = j;
    }
    return out.map(c => ({ a1: c.a1, a2: c.a2, p: c.psum / c.pw, wd: c.wd }))
        .filter(e => e.a2 - e.a1 >= minLen)
        .sort((a, b) => a.p - b.p || a.a1 - b.a1);
}

async function examPaperReadPageText(page:PdfGeometryPage, viewport:Viewport):Promise<TextRect[]> {
    const rects:TextRect[] = [];
        const tc = await page.getTextContent();
        if (!record(tc)||!Array.isArray(tc.items) || tc.items.length > 6000) throw Error('Page text is too complex.');
        for (const raw of tc.items) {
            if (!record(raw)||typeof raw.str!=='string'||!raw.str.trim()||!raw.transform)continue;
            const it={str:raw.str,transform:matrix(raw.transform),width:finite(raw.width)?raw.width:0};
            const m = examPaperMulMatrix(viewport.transform, it.transform);
            const rotated = Math.abs(m[1]) > Math.abs(m[0]) * 0.5;
            const size = Math.max(4, Math.hypot(m[2], m[3]));
            const wid = Math.max(2, Math.abs(it.width || 0) * viewport.scale);
            if (rotated) {
                // 90-degree text (table headers, axis titles): box swapped
                rects.push({ x: m[4] - size * 0.9, y: m[5] - wid, w: size * 1.1, h: wid, str: it.str });
            } else {
                rects.push({ x: m[4], y: m[5] - size * 0.9, w: wid, h: size * 1.15, str: it.str, size });
            }
        }
    // Some papers print a blank as one "_" item per character: glue neighbouring underscores into one run.
    const merged:TextRect[] = [];
    for (const r of rects) {
        const prev = merged[merged.length - 1];
        if (prev && /^_+$/.test(r.str.trim()) && /^_+$/.test(prev.str.trim()) && Math.abs(prev.y - r.y) < 2 && r.x - (prev.x + prev.w) < 3 && r.x >= prev.x) {
            prev.w = r.x + r.w - prev.x; prev.str += r.str.trim();
        } else merged.push({ ...r, str: /^_+$/.test(r.str.trim()) ? r.str.trim() : r.str });
    }
    return merged;
}

// ---- Frames: closed axis-aligned rectangles rebuilt from the edge lists ------------
function examPaperFindFrames(H:Edge[], V:Edge[], _pageW:number, pageH:number):Rect[] {
    const TOL = 2.6, MINH = 9, MINW = 9;
    const hs = H.filter(e => e.a2 - e.a1 >= MINW);
    const vs = V.filter(e => e.a2 - e.a1 >= MINH);
    if (hs.length * hs.length * vs.length > 12000000) throw Error('Page geometry is too complex.');
    if (hs.length > 900 || vs.length > 1200) return [];   // map / artwork page, not a form
    const maxH = pageH * 0.9;
    const seen = new Set();
    const frames:Rect[] = [];
    for (let i = 0; i < hs.length; i++) {
        const T = hs[i]!;
        for (let j = i + 1; j < hs.length; j++) {
            const B = hs[j]!;
            const dh = B.p - T.p;
            if (dh < MINH) continue;
            if (dh > maxH) break;
            const ox1 = Math.max(T.a1, B.a1), ox2 = Math.min(T.a2, B.a2);
            if (ox2 - ox1 < MINW) continue;
            let L:number|null = null, R:number|null = null;
            for (const v of vs) {
                if (v.p < ox1 - TOL || v.p > ox2 + TOL) continue;
                if (v.a1 > T.p + TOL || v.a2 < B.p - TOL) continue;
                if (L === null || v.p < L) L = v.p;
                if (R === null || v.p > R) R = v.p;
            }
            if (L === null || R===null || R - L < MINW) continue;
            const key = Math.round(L) + ',' + Math.round(T.p) + ',' + Math.round(R) + ',' + Math.round(B.p);
            if (seen.has(key)) continue;
            seen.add(key);
            frames.push({ x0: L, y0: T.p, x1: R, y1: B.p });
            if (frames.length > 600) throw Error('Page contains too many overlapping frames.');
        }
    }
    return frames;
}

// Splits a frame into its cells using edges that run all the way across it.
function examPaperCellsOf(f:Rect, H:Edge[], V:Edge[]):Rect[] {
    const TOL = 2.6;
    const xs = [f.x0, f.x1], ys = [f.y0, f.y1];
    for (const v of V) {
        if (v.p > f.x0 + 4 && v.p < f.x1 - 4 && v.a1 <= f.y0 + TOL && v.a2 >= f.y1 - TOL) xs.push(v.p);
    }
    for (const h of H) {
        if (h.p > f.y0 + 4 && h.p < f.y1 - 4 && h.a1 <= f.x0 + TOL && h.a2 >= f.x1 - TOL) ys.push(h.p);
    }
    const uniq = (arr:number[]) => arr.sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1]! > 3);
    const ux = uniq(xs), uy = uniq(ys);
    const cells:Rect[] = [];
    if (ux.length < 2 || uy.length < 2 || (ux.length - 1) * (uy.length - 1) > 150) return cells;
    if (ux.length === 2 && uy.length === 2) return cells;
    for (let r = 0; r < uy.length - 1; r++)
        for (let c = 0; c < ux.length - 1; c++)
            cells.push({ x0: ux[c]!, y0: uy[r]!, x1: ux[c + 1]!, y1: uy[r + 1]! });
    return cells;
}

// Text lines (clusters of same-row text items) whose centre lies inside the rect.
function examPaperTextLinesIn(r:Rect, textRects:TextRect[]):TextLine[] {
    const items = textRects.filter(t => {
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
        return cx > r.x0 + 1 && cx < r.x1 - 1 && cy > r.y0 + 1 && cy < r.y1 - 1;
    }).sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2));
    const lines:TextLine[] = [];
    for (const t of items) {
        const cy = t.y + t.h / 2;
        const last = lines[lines.length - 1];
        if (last && Math.abs(cy - last.cy) < Math.max(4, t.h * 0.6)) {
            last.left = Math.min(last.left, t.x); last.right = Math.max(last.right, t.x + t.w);
            last.top = Math.min(last.top, t.y); last.bottom = Math.max(last.bottom, t.y + t.h);
            last.chars += t.str.trim().length; last.cy = (last.cy + cy) / 2;
            last.text += ' ' + t.str;
        } else {
            lines.push({ left: t.x, right: t.x + t.w, top: t.y, bottom: t.y + t.h, cy, chars: t.str.trim().length, text: t.str });
        }
    }
    return lines;
}

// Vertical dividers that split an (empty) frame into separate answer cells. Graph-paper grids have
// dozens of light lines; real cell borders are visibly heavier, so for grid-like frames only the heavy ones count.
function examPaperColumnSplits(f:Rect, V:Edge[]) {
    const T = 2.6;
    const inner = V.filter(v => v.p > f.x0 + 8 && v.p < f.x1 - 8 && v.a1 <= f.y0 + T && v.a2 >= f.y1 - T);
    if (!inner.length) return [];
    let use = inner;
    if (inner.length > 5) {
        const ws = inner.map(v => v.wd || 1).sort((a, b) => a - b), med = ws[Math.floor(ws.length / 2)]!;
        use = inner.filter(v => (v.wd || 1) >= med * 1.3);
    }
    return use.map(v => v.p).sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1]! > 6);
}

// ---- Tables: ruled grids with printed cells and empty cells ------------------------
// Cells are whatever the rules enclose, so merged cells and part-width rules work.
type Cell=Rect&{words:TextRect[];art:boolean};
function examPaperGridCells(H:Edge[], V:Edge[]):Rect[] {
    const cluster = (values:number[]) => values.sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1]! > 3.5);
    const hs = H.filter(e => e.a2 - e.a1 >= 10), vs = V.filter(e => e.a2 - e.a1 >= 10);
    const xs = cluster(vs.map(e => e.p)), ys = cluster(hs.map(e => e.p));
    const nx = xs.length - 1, ny = ys.length - 1;
    // squared paper and artwork have hundreds of rules; neither is a table
    if (nx < 1 || ny < 1 || nx > 60 || ny > 90) return [];
    const across = xs.slice(0, nx).map((x, i) => ys.map(y => hs.some(e => Math.abs(e.p - y) < 4 && e.a1 <= x + 4 && e.a2 >= xs[i + 1]! - 4)));
    const down = ys.slice(0, ny).map((y, j) => xs.map(x => vs.some(e => Math.abs(e.p - x) < 4 && e.a1 <= y + 4 && e.a2 >= ys[j + 1]! - 4)));
    const seen = new Uint8Array(nx * ny);
    const cells:Rect[] = [];
    for (let start = 0; start < nx * ny; start++) {
        if (seen[start]) continue;
        const todo = [start]; seen[start] = 1;
        let i0 = nx, i1 = 0, j0 = ny, j1 = 0, count = 0, closed = true;
        while (todo.length) {
            const at = todo.pop()!, i = at % nx, j = (at - i) / nx;
            count++; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
            const sides:[boolean, number, boolean][] = [
                [down[j]![i]!, at - 1, i > 0], [down[j]![i + 1]!, at + 1, i < nx - 1],
                [across[i]![j]!, at - nx, j > 0], [across[i]![j + 1]!, at + nx, j < ny - 1]];
            for (const [wall, next, inside] of sides) {
                if (wall) continue;
                if (!inside) closed = false;
                else if (!seen[next]) { seen[next] = 1; todo.push(next); }
            }
        }
        if (closed && count === (i1 - i0 + 1) * (j1 - j0 + 1)) cells.push({ x0: xs[i0]!, y0: ys[j0]!, x1: xs[i1 + 1]!, y1: ys[j1 + 1]! });
    }
    return cells;
}
type TableResult = {boxes:AnswerRect[]; checks:Rect[]; regions:Rect[]; cells:Rect[]};
function examPaperTables(geo:Geometry, textRects:TextRect[], pageW:number, pageH:number):TableResult {
    const out:TableResult = { boxes: [], checks: [], regions: [], cells: [] };
    const art = [...geo.images, ...geo.diags, ...geo.curves];
    const cells:Cell[] = examPaperGridCells(geo.H, geo.V)
        .filter(c => c.x1 - c.x0 >= 16 && c.y1 - c.y0 >= 12 && (c.x1 - c.x0) * (c.y1 - c.y0) < pageW * pageH * .3)
        .map(c => ({ ...c, words: textRects.filter(t => { const x = t.x + t.w / 2, y = t.y + t.h / 2; return x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && !/^[\s()[\]{}.,;:\-\u2212|/]+$/.test(t.str); }),
            art: art.some(a => Math.min(a.x1, c.x1 - 2) - Math.max(a.x0, c.x0 + 2) > 3 && Math.min(a.y1, c.y1 - 2) - Math.max(a.y0, c.y0 + 2) > 3) }));
    // cells that share a side belong to one table
    const touches = (a:Rect, b:Rect) => {
        const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        return ox > 8 && oy > -8 || oy > 8 && ox > -8;
    };
    const left = new Set(cells);
    const page = textRects.map(t => t.str).join(' ').replace(/\s+/g, ' ');
    const ticking = /\btick\b|\u2713|\u2714|\uF0FC|cuir tic|\(\s*\uF0D6\s*\)/i.test(page);
    const asks = ticking || /\b(complete|fill(ing)? in|insert|match(ing)?|place the|enter)\b|\b(write|put|indicate)\b[^.?!]{0,90}\b(table|box(es)?|grid|column|spaces?)\b|\b(table|box(es)?|grid|spaces?) (below|provided)\b|l\u00edon |ceangail|sa (bhosca|tábla|ngreille)|trage .{0,40}ein|ergänze|complétez|cochez|completa|señala|marca /i.test(page);
    while (left.size) {
        const first = left.values().next().value!;
        const table = [first]; left.delete(first);
        for (let i = 0; i < table.length; i++) for (const c of left) if (touches(table[i]!, c)) { table.push(c); left.delete(c); }
        if (table.length < 3) continue;
        const rows:Cell[][] = [];
        for (const c of table.slice().sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
            const row = rows[rows.length - 1];
            if (row && c.y0 - row[0]!.y0 < 8) row.push(c); else rows.push([c]);
        }
        if (!rows.some(r => r.length >= 2)) continue;       // a single column is a writing area
        const sameColumn = (a:Rect, b:Rect) => Math.abs(a.x0 - b.x0) < 6 && Math.abs(a.x1 - b.x1) < 6;
        const has = (c:Cell) => c.words.length > 0 || c.art;
        // small equal squares are working paper or a graph grid, not a table
        const middle = (size:(c:Cell)=>number) => table.map(size).sort((a, b) => a - b)[table.length >> 1]!;
        const mw = middle(c => c.x1 - c.x0), mh = middle(c => c.y1 - c.y0);
        if (mw < 60 && mw < mh * 1.8 && mh < mw * 1.8 && table.filter(c => !c.words.length && Math.abs(c.x1 - c.x0 - mw) < 4 && Math.abs(c.y1 - c.y0 - mh) < 4).length >= Math.max(12, table.length * .7)) continue;
        const top = rows[0]!.slice().sort((a, b) => a.x0 - b.x0);
        // headings are shallow; a tall first row with a label is a row to fill in
        const depth = rows.map(r => Math.min(...r.map(c => c.y1 - c.y0))).sort((a, b) => a - b)[rows.length >> 1]!;
        const heading = rows.length > 2 && top.filter(has).length >= 2 && Math.min(...top.map(c => c.y1 - c.y0)) <= depth * 1.4;
        const header = rows.length > 1 && top.length >= 2 && (top.slice(1).every(has) || heading) ? top : [];
        const body = header.length ? rows.slice(1).flat() : table;
        const blank = body.filter(c => !has(c) && c.x1 - c.x0 >= 22 && c.y1 - c.y0 >= 14);
        // a column that is empty all the way down, beside printed rows, is there to be filled
        const answerColumn = blank.some(c => {
            let column = body.filter(o => sameColumn(o, c)).sort((a, b) => a.y0 - b.y0);
            // a worked example may fill one end row
            const printed = (o:Cell|undefined) => !!o && !o.art && o.words.length > 0;
            const example = column.length >= 3 && (printed(column[0]) || printed(column[column.length - 1]));
            if (example) column = printed(column[0]) ? column.slice(1) : column.slice(0, -1);
            return column.every(o => !has(o) && body.some(n => n !== o && has(n) && Math.abs(n.y0 - o.y0) < 8))
                && (header.length > 0 && !example || column.length >= 2);
        });
        const filled = table.filter(has).length;
        const region = { x0: Math.min(...table.map(c => c.x0)), y0: Math.min(...table.map(c => c.y0)), x1: Math.max(...table.map(c => c.x1)), y1: Math.max(...table.map(c => c.y1)) };
        // a headed table with nothing under the headings is waiting to be written in
        const empty = header.length >= 2 && blank.length === body.length;
        // a roomy cell holding only "Trend:", "1." or "(ii)" is written below or beside its label
        // ...as is one that runs the width of the table with only a short name at the left
        const banner = (c:Cell) => c.x1 - c.x0 > .9 * (region.x1 - region.x0) && c.x1 - Math.max(...c.words.map(t => t.x + t.w)) >= 250 && c.words.map(t => t.str).join(' ').trim().length <= 28 &&
            Math.min(...c.words.map(t => t.x)) - c.x0 < 20 && !c.words.some(t => t.str.includes('@'));
        const labelled = (c:Cell) => !c.art && c.words.length > 0 && c.x1 - c.x0 >= 80 && (banner(c) || /^[^:]{0,27}:$|^\(?([0-9]{1,2}|[ivx]{1,4}|[a-z])[.)]$|^([^:]{1,27}:\s*){2,4}$|^[A-H]$/i.test(c.words.map(t => t.str).join(' ').trim())) &&
            (c.y1 - Math.max(...c.words.map(t => t.y + t.h)) >= 24 || c.x1 - Math.max(...c.words.map(t => t.x + t.w)) >= 60) &&
            // a letter names a row only at the left of its cell; centred, it is an answer already given
            (!/^[A-H]$/i.test(c.words.map(t => t.str).join(' ').trim()) || Math.min(...c.words.map(t => t.x)) - c.x0 < 20) &&
            // a cramped label beside an empty cell names that cell, which is where the answer goes
            !((/^[A-H]$/i.test(c.words.map(t => t.str).join(' ').trim()) || (/:\s*$/.test(c.words.map(t => t.str).join(' ')) || c.y1 - Math.max(...c.words.map(t => t.y + t.h)) < 24) && c.x1 - Math.max(...c.words.map(t => t.x + t.w)) < 150) &&
                body.some(o => o !== c && Math.abs(o.y0 - c.y0) < 8 && o.x0 > c.x1 - 6 && o.x0 < c.x1 + 10 && !has(o))) &&
            // a heading beside a printed value names it; there is nothing to write
            !(/:\s*$/.test(c.words.map(t => t.str).join(' ')) && body.some(o => o !== c && Math.abs(o.y0 - c.y0) < 8 && o.x0 > c.x1 - 6 && o.x0 < c.x1 + 10 &&
                o.words.length > 0 && !/:\s*$/.test(o.words.map(t => t.str).join(' '))));
        const fill = blank.length > 0 && filled > 0 && (empty || answerColumn || asks && filled >= 2) || asks && body.filter(labelled).length >= 2;
        // printed figures with a few gaps: information to read, nothing to write
        const data = !fill && header.length > 0 && rows.length >= 3 && filled >= table.length * .55;
        if (!fill && !data) continue;
        out.regions.push(region); out.cells.push(...table.filter(c => c.words.length > 0 || !c.art || c.x1 - c.x0 < 150 || c.y1 - c.y0 < 90));
        if (!fill) continue;
        const answers:Cell[] = [];
        for (const c of body) {
            if (c.x1 - c.x0 < 22 || c.y1 - c.y0 < 14) continue;
            if (!has(c)) { answers.push(c); continue; }
            if (!labelled(c)) continue;
            const right = Math.max(...c.words.map(t => t.x + t.w)), low = Math.max(...c.words.map(t => t.y + t.h));
            // several labels stacked in one cell are answered beside them
            if (c.y1 - low >= 24 && !/:[^:]+:/.test(c.words.map(t => t.str).join(' '))) out.boxes.push({ x0: c.x0 + 2.5, y0: low + 1, x1: c.x1 - 2.5, y1: c.y1 - 2 });
            else out.boxes.push({ x0: right + 4, y0: c.y0 + 2, x1: c.x1 - 2.5, y1: c.y1 - 2 });
        }
        // ticks or writing is decided by the heading and the lines just above this table
        const lead = textRects.filter(t => t.y + t.h / 2 > region.y0 - 75 && t.y + t.h / 2 < region.y0).concat(table.flatMap(c => c.words)).map(t => t.str).join(' ');
        const written = /\b(number|letter|order|sequence|uimhir|litir)\b|\bwrite\b/i.test(lead);
        const tickTable = /\btick|\u2713|\u2714|\uf0fc|cuir tic/i.test(lead);
        const ticked = ticking && !written && (tickTable || !/\b(complete|calculate|balance|insert|fill)\b/i.test(lead));
        // a shallow empty cell with nothing printed level with it is one ruled line of a longer answer
        const line = (c:Cell) => c.y1 - c.y0 <= 44 && !table.some(o => o.words.some(t => t.y + t.h / 2 > c.y0 + 1 && t.y + t.h / 2 < c.y1 - 1));
        const used = new Set<Cell>();
        answers.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
        // a run of lines ends where a taller cell beside it (the row's heading) does
        const breaks = (a:Cell, b:Cell) => table.some(o => o.y1 - o.y0 > 1.8 * (a.y1 - a.y0) && o.y1 > a.y1 - 6 && o.y1 < b.y0 + 6);
        for (const c of answers) {
            if (used.has(c)) continue;
            // such lines become one box, typed line by line
            const group = [c];
            if (line(c) && !(ticked && c.x1 - c.x0 <= 105)) for (const o of answers) {
                const last = group[group.length - 1]!;
                if (o !== c && !used.has(o) && sameColumn(o, c) && Math.abs(o.y0 - last.y1) < 8 && line(o) && !breaks(last, o)) group.push(o);
            }
            group.forEach(o => used.add(o));
            const x0 = c.x0 + 2.5, x1 = c.x1 - 2.5, y0 = c.y0 + 2, y1 = group[group.length - 1]!.y1 - 2;
            const w = x1 - x0, h = y1 - y0;
            if (group.length === 1 && (ticked && h <= 75 && (w <= 105 || w <= 170 && tickTable) || !written && w <= 42 && h <= 42 && !answers.some(o => o !== c && Math.abs(o.y0 - c.y0) < 8))) {
                const side = Math.min(w, h, 26), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
                out.checks.push({ x0: cx - side / 2, y0: cy - side / 2, x1: cx + side / 2, y1: cy + side / 2 });
            } else out.boxes.push({ x0, y0, x1, y1, ...(group.length > 1 ? { rowH: (y1 - y0 + 4) / group.length } : {}) });
        }
    }
    return out;
}

// Decides what a frame is. Returns:
//   { kind:'check', box }      small empty square-ish box -> tick box
//   { kind:'text',  box }      writing area (trimmed to the text-free part of the frame)
//   { kind:'container' }       table / diagram / text-heavy -- look at its cells instead
//   { kind:'reject' }
function examPaperClassifyFrame(f:Rect, ctx:FrameContext):FrameResult {
    const { textRects, images, curves, pageW, pageH } = ctx;
    const fw = f.x1 - f.x0, fh = f.y1 - f.y0;
    if (fw < 9 || fh < 9) return { kind: 'reject' };
    // a page border or big layout box, unless it frames a blank sheet under at most a heading
    if (fw * fh > pageW * pageH * 0.55 && ([...images, ...curves, ...(ctx.diags || [])].some(a => a.x1 > f.x0 + 3 && a.x0 < f.x1 - 3 && a.y1 > f.y0 + 3 && a.y0 < f.y1 - 3) ||
        // printed graph paper is for drawing
        (ctx.H || []).filter(h => h.p > f.y0 + 3 && h.p < f.y1 - 3 && h.a1 > f.x0 - 3 && h.a2 < f.x1 + 3).some((h, i, all) => all.length > 30 && i > 0 && h.p - all[i - 1]!.p < 11) ||
        textRects.some(t => t.x + t.w / 2 > f.x0 && t.x + t.w / 2 < f.x1 && t.y + t.h / 2 > f.y0 + fh * .12 && t.y + t.h / 2 < f.y1))) return { kind: 'container' };

    // a graph's axes: rows/columns of bare numbers hugging the left or bottom edge => a draw-here area
    const num = (t:TextRect) => /^[-\u2212\u2013]?\d+([.,]\d+)?%?$/.test(t.str.trim());
    const leftNums = textRects.filter(t => num(t) && t.x + t.w > f.x0 - 40 && t.x + t.w <= f.x0 + 2 && t.y + t.h / 2 > f.y0 - 8 && t.y + t.h / 2 < f.y1 + 8).length;
    const botNums = textRects.filter(t => num(t) && t.y >= f.y1 - 2 && t.y < f.y1 + 30 && t.x + t.w / 2 > f.x0 - 8 && t.x + t.w / 2 < f.x1 + 8).length;
    if (leftNums >= 3 || botNums >= 3) return { kind: 'container', drawing: true };

    // "( , )" style coordinate/answer slots: brackets and commas are not text to type around
    // Word leaves a stray hidden "(e)" in the middle of some one-line answer frames
    const lines = examPaperTextLinesIn(f, textRects).filter(l => !/^[\s()[\]{}.,;:\-\u2212|/]+$/.test(l.text) &&
        !(fh < 60 && l.left - f.x0 > fw * .3 && f.x1 - l.right > fw * .3 && /^\([a-h]\)$/.test(l.text.trim())));

    // tick box: small, empty, roughly square
    if (fw <= 58 && fh <= 58 && fw >= 9 && fh >= 9 && Math.max(fw, fh) / Math.min(fw, fh) <= 1.9 && lines.length === 0) {
        return { kind: 'check', box: { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1 } };
    }

    // a diagram made of several separate empty fill-in boxes ("[ ] + [ ]  =  [ ]"): the boxes are the answers
    if (fw > 120 && ctx.frames) {
        const inside = ctx.frames.filter(k => k !== f && k.x0 >= f.x0 - 2 && k.x1 <= f.x1 + 2 && k.y0 >= f.y0 - 2 && k.y1 <= f.y1 + 2 &&
            k.x1 - k.x0 >= 36 && k.y1 - k.y0 >= 18 && k.x1 - k.x0 <= 170 && k.y1 - k.y0 <= 70 && examPaperTextLinesIn(k, textRects).length === 0);
        const minimal = inside.filter(k => !inside.some(o => o !== k && o.x0 >= k.x0 - 2 && o.x1 <= k.x1 + 2 && o.y0 >= k.y0 - 2 && o.y1 <= k.y1 + 2 && (o.x1 - o.x0) * (o.y1 - o.y0) < (k.x1 - k.x0) * (k.y1 - k.y0)));
        // separate fill-in boxes have heavy borders; the cells a graph-paper grid makes between its light lines do not
        const side = (arr:Edge[], pos:number, a:number, b:number) => Math.max(0, ...arr.filter(e => Math.abs(e.p - pos) < 2.6 && e.a1 <= a + 3 && e.a2 >= b - 3).map(e => e.wd || 1));
        const heavy = (k:Rect) => Math.min(side(ctx.H, k.y0, k.x0, k.x1), side(ctx.H, k.y1, k.x0, k.x1), side(ctx.V, k.x0, k.y0, k.y1), side(ctx.V, k.x1, k.y0, k.y1)) >= 0.95;
        const uniq = minimal.filter((k, i) => minimal.findIndex(o => Math.abs(o.x0 - k.x0) < 3 && Math.abs(o.y0 - k.y0) < 3) === i && heavy(k));
        if (uniq.length >= 3) return { kind: 'composite', kids: uniq };
    }

    // the same goes for a sheet of ruled lines, which carry on under the margin of the picture
    const rules = (ctx.H || []).filter(h => h.p > f.y0 + 4 && h.p < f.y1 - 4 && h.a1 <= f.x0 + 4 && h.a2 >= f.x1 - 4);
    // (writing lines, not the close ruling of squared paper)
    const ys = rules.map(h => h.p).sort((a, b) => a - b);
    const ruledSheet = fw >= 150 && rules.length >= 2 && ys[ys.length - 1]! - ys[0]! >= 26 * (ys.length - 1);
    // a wide picture with the answer lines running across it is blank padding, not artwork
    const pictures = images.filter(im => !(ruledSheet && im.x1 - im.x0 >= fw * .9 && rules.some(h => h.p > im.y0 + 4 && h.p < im.y1 - 4)));

    // pre-drawn artwork inside the frame (a diagram/graph with a picture or curves)
    const imgArea = pictures.reduce((s, im) => {
        const ix = Math.min(im.x1, f.x1) - Math.max(im.x0, f.x0), iy = Math.min(im.y1, f.y1) - Math.max(im.y0, f.y0);
        return s + (ix > 0 && iy > 0 ? ix * iy : 0);
    }, 0);
    // a picture's blank margin often laps over the end of a one-line answer frame
    const oneLine = fh >= 28 && fh < 60 && fw >= 150;
    const lapping = oneLine || ruledSheet;
    if (imgArea > fw * fh * (lapping ? 0.3 : 0.12)) return { kind: 'container' };
    // Sloped lines and big curves are drawn artwork. Artwork covering much of the frame = a graph/diagram
    // (nothing to type into); a small drawing in a corner just shrinks the writing space around it.
    const inF = (c:Rect) => c.x0 >= f.x0 - 2 && c.x1 <= f.x1 + 2 && c.y0 >= f.y0 - 2 && c.y1 <= f.y1 + 2;
    const slopeSegs = (ctx.diags || []).filter(inF);
    const bigCurves = curves.filter(c => inF(c) && Math.max(c.x1 - c.x0, c.y1 - c.y0) >= 30);
    const ink = slopeSegs.concat(bigCurves);
    let drawBox:Rect|null = null;
    if (ink.length && (slopeSegs.length >= 2 || bigCurves.length)) {
        drawBox = { x0: Math.min(...ink.map(c => c.x0)) - 4, y0: Math.min(...ink.map(c => c.y0)) - 4, x1: Math.max(...ink.map(c => c.x1)) + 4, y1: Math.max(...ink.map(c => c.y1)) + 4 };
        if ((drawBox.x1 - drawBox.x0) * (drawBox.y1 - drawBox.y0) > fw * fh * 0.35) return { kind: 'container', drawing: true };
    }

    // Short printed labels at the left/right edge ("Justify:", "1.", "Reason 2:", "(lines 1-10)")
    // are not part of the writing area; real text is.
    const labels:(TextLine&{side:'L'|'R'})[] = [], blocks:Omit<TextLine,'cy'>[] = [];
    for (const ln of lines) {
        const wid = ln.right - ln.left;
        const nearLeft = ln.left - f.x0 <= Math.max(14, fw * 0.12), nearRight = f.x1 - ln.right <= Math.max(14, fw * 0.12);
        if (ln.chars <= 28 && wid <= fw * 0.34 && (nearLeft || nearRight) && !/_{3,}/.test(ln.text)) labels.push({ ...ln, side: nearLeft ? 'L' : 'R' });
        else blocks.push(ln);
    }
    for (const im of pictures) {
        if (im.x1 < f.x0 + 2 || im.x0 > f.x1 - 2 || im.y1 < f.y0 + 2 || im.y0 > f.y1 - 2) continue;
        if (lapping && (im.x0 > f.x0 + fw * .6 || im.x1 < f.x0 + fw * .1)) continue;
        blocks.push({ top: Math.max(f.y0, im.y0), bottom: Math.min(f.y1, im.y1), left: im.x0, right: im.x1, chars: 99, text: '' });
    }
    if (drawBox) blocks.push({ top: Math.max(f.y0, drawBox.y0), bottom: Math.min(f.y1, drawBox.y1), left: drawBox.x0, right: drawBox.x1, chars: 99, text: '' });
    // numbered lines of a program listing are something to read
    if (blocks.length > 6 || lines.filter(l => /^\s*\d{1,2}\s+\S/.test(l.text)).length >= 5) return { kind: 'container' };
    const blockArea = blocks.reduce((s, b) => s + (Math.min(b.right, f.x1) - Math.max(b.left, f.x0)) * (b.bottom - b.top), 0);
    if (blockArea > fw * fh * 0.3) return { kind: 'container' };

    // biggest text-free vertical gap
    type Gap={top:number;bottom:number;h:number};
    let cursor = f.y0;
    const gap:{best:Gap|null}={best:null};
    const consider = (top:number, bottom:number) => {
        const h = bottom - top;
        const best=gap.best;
        if (!best || h > best.h + 12 || (Math.abs(h - best.h) <= 12 && top > best.top)) gap.best = { top, bottom, h };
    };
    for (const b of blocks.sort((a, c) => a.top - c.top)) {
        consider(cursor, b.top - 1);
        cursor = Math.max(cursor, b.bottom + 1);
    }
    consider(cursor, f.y1);
    const best=gap.best;
    if (!best || best.h < 15) return { kind: 'container' };

    const gTop = best.top <= f.y0 + 0.5 ? f.y0 + 2 : best.top + 1;
    const gBottom = best.bottom >= f.y1 - 0.5 ? f.y1 - 2 : best.bottom - 1;

    // row pitch of the printed ruling inside the writing area (lines spanning the frame)
    const ruleYs = (ctx.H || []).filter(h => h.p > gTop + 4 && h.p < gBottom - 4 && h.a1 <= f.x0 + 4 && h.a2 >= f.x1 - 4).map(h => h.p).sort((a, b) => a - b);
    const edgesY = [gTop - 2].concat(ruleYs, [gBottom + 2]);
    let rowH:number|null = null;
    if (ruleYs.length) {
        const gaps = []; for (let i = 1; i < edgesY.length; i++) gaps.push(edgesY[i]! - edgesY[i - 1]!);
        gaps.sort((a, b) => a - b); rowH = gaps[Math.floor(gaps.length / 2)]??null;
        if (rowH!==null&&(rowH < 14 || rowH > 70)) rowH = null;
    }
    const rowAbove = (y:number) => { let r = gTop; for (const ry of ruleYs) if (ry <= y + 1) r = ry + 1; return r; };

    // Sections: a label at the far left starts a (sub-)answer; a label deeper in the frame
    // ("Reason 2:" in the middle) starts another section of its own.
    const L = labels.filter(l => l.side === 'L' && l.cy > gTop - 2 && l.cy < gBottom + 2).sort((a, b) => a.cy - b.cy);
    const R = labels.filter(l => l.side === 'R' && l.cy > gTop - 2 && l.cy < gBottom + 2);
    const pitch = rowH || Math.max(18, (L[0] ? (L[0]!.bottom - L[0]!.top) * 1.5 : 20));
    const starts:{top:number;label:(typeof labels)[number]|null}[] = [];   // {top, label}
    if (!L.length || L[0]!.top > gTop + pitch * 0.9) starts.push({ top: gTop, label: null });
    for (const lb of L) {
        const t = lb.top > gTop + pitch * 0.9 ? Math.max(gTop, rowAbove(lb.top)) : gTop;
        if (starts.length && Math.abs(starts[starts.length - 1]!.top - t) < 4 && starts[starts.length - 1]!.label) continue;  // two labels on one row
        if (starts.length && Math.abs(starts[starts.length - 1]!.top - t) < 4 && !starts[starts.length - 1]!.label) { starts[starts.length - 1]!.label = lb; continue; }
        starts.push({ top: t, label: lb });
    }
    const boxes:AnswerRect[] = [];
    for (let i = 0; i < starts.length; i++) {
        const top = starts[i]!.top, bottom = i + 1 < starts.length ? starts[i + 1]!.top - 1 : gBottom;
        if (bottom - top < 12) continue;
        let x0 = f.x0 + 2.5, x1 = f.x1 - 2.5;
        for (const rl of R) if (rl.cy > top - 2 && rl.cy < bottom + 2) x1 = Math.min(x1, rl.left - 5);
        let indent = 0;
        const lb = starts[i]!.label;
        if (lb && lb.cy < top + pitch * 1.2) indent = Math.max(0, lb.right + 5 - x0);
        if (x1 - x0 - indent < 40) { x1 = f.x1 - 2.5; indent = Math.min(indent, (x1 - x0) * 0.5); }
        boxes.push({ x0, y0: top, x1, y1: bottom, indent, rowH: (rowH || (indent ? pitch : null)) });
    }
    const ok = boxes.filter(bx => bx.y1 - bx.y0 >= 14 && bx.x1 - bx.x0 >= 44 && (bx.y1 - bx.y0) <= (bx.x1 - bx.x0) * 6);
    if (!ok.length) return { kind: 'reject' };
    // "£ [      ]" / "€ [      ]": a currency sign sitting in an otherwise empty field is an input, not table layout
    const field = blocks.length === 0 && labels.length === 1 && /^[\u20AC\u00A3$\u00A5]$/.test(labels[0]!.text.trim());
    return { kind: 'text', boxes: ok, empty: blocks.length === 0, field, drawBox };
}

// A blank cell that sits beside/above/below cells holding text, inside one continuous
// table, is a data cell -- not somewhere to type an answer.
function examPaperIsTableCell(f:Rect, geo:Geometry, textRects:TextRect[]) {
    const T = 2.6;
    const hasText = (x0:number, y0:number, x1:number, y1:number) => textRects.some(t => {
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
        return cx > x0 && cx < x1 && cy > y0 && cy < y1;
    });
    let xl:number|null = null, xr:number|null = null, ya:number|null = null, yb:number|null = null;
    for (const v of geo.V) {
        if (v.a1 > f.y0 + T || v.a2 < f.y1 - T) continue;
        if (v.p < f.x0 - T && (xl === null || v.p > xl)) xl = v.p;
        if (v.p > f.x1 + T && (xr === null || v.p < xr)) xr = v.p;
    }
    for (const h of geo.H) {
        if (h.a1 > f.x0 + T || h.a2 < f.x1 - T) continue;
        if (h.p < f.y0 - T && (ya === null || h.p > ya)) ya = h.p;
        if (h.p > f.y1 + T && (yb === null || h.p < yb)) yb = h.p;
    }
    // neighbours only count when the row's top/bottom rules run on into them (shared table rules)
    const ruleRuns = (y:number, xa:number, xb:number) => geo.H.some(h => Math.abs(h.p - y) < T && h.a1 <= xa + T && h.a2 >= xb - T);
    if (xl !== null && f.x0 - xl < 420 && (ruleRuns(f.y0, xl, f.x0) || ruleRuns(f.y1, xl, f.x0)) && hasText(xl, f.y0, f.x0 - 1, f.y1)) return true;
    if (xr !== null && xr - f.x1 < 420 && (ruleRuns(f.y0, f.x1, xr) || ruleRuns(f.y1, f.x1, xr)) && hasText(f.x1 + 1, f.y0, xr, f.y1)) return true;
    const continuous = (x:number, a:number, b:number) => geo.V.some(v => Math.abs(v.p - x) < T && v.a1 <= a + T && v.a2 >= b - T);
    if (ya !== null && f.y0 - ya <= 60 && (continuous(f.x0, ya, f.y0) || continuous(f.x1, ya, f.y0)) && hasText(f.x0, ya, f.x1, f.y0 - 1)) return true;
    if (yb !== null && yb - f.y1 <= 60 && (continuous(f.x0, f.y1, yb) || continuous(f.x1, f.y1, yb)) && hasText(f.x0, f.y1 + 1, f.x1, yb)) return true;
    return false;
}

// A framed page or panel of evenly ruled writing lines (answer books, essay space). Every pair of
// its rules also makes a "frame", so left to the frame pass it yields several overlapping boxes.
// Such a sheet is one writing area, found before any frame is examined.
function examPaperRuledSheets(geo:Geometry, textRects:TextRect[], pageW:number) {
    const lines = geo.H.filter(h => h.a2 - h.a1 >= pageW * 0.4).sort((a, b) => a.p - b.p);
    const groups:Edge[][] = [];
    for (const h of lines) {
        const g = groups.find(g => Math.abs(g[0]!.a1 - h.a1) <= 6 && Math.abs(g[0]!.a2 - h.a2) <= 6);
        if (!g) groups.push([h]);
        else if (h.p - g[g.length - 1]!.p > 3) g.push(h);
    }
    const sheets:{region:Rect;boxes:AnswerRect[]}[] = [];
    for (const g of groups) {
        let start = 0;
        while (start + 3 < g.length) {
            const pitch = g[start + 1]!.p - g[start]!.p;
            let end = start + 1;
            while (end + 1 < g.length && Math.abs(g[end + 1]!.p - g[end]!.p - pitch) <= 4) end++;
            // Only long sheets: shorter panels yield one box from the frame pass, and a part of a
            // labelled run must not be claimed on its own.
            if (pitch < 14 || pitch > 80 || end - start < 8) { start = Math.max(start + 1, end - 1); continue; }
            const region = { x0: g[start]!.a1, x1: g[start]!.a2, y0: g[start]!.p, y1: g[end]!.p };
            const rows = end - start, first = start === 0 || g[start]!.p - g[start - 1]!.p > pitch * 1.5;
            start = end;
            const w = region.x1 - region.x0;
            if (!first) continue;
            const spans = (v:Edge) => v.a1 <= region.y0 + 3 && v.a2 >= region.y1 - 3;
            // open rules (no side borders) are handled by the ruled-band pass
            if (![region.x0, region.x1].every(x => geo.V.some(v => Math.abs(v.p - x) <= 4 && spans(v)))) continue;
            if ([...geo.diags, ...geo.curves, ...geo.images].some(d => d.x1 > region.x0 + 3 && d.x0 < region.x1 - 3 && d.y1 > region.y0 + 3 && d.y0 < region.y1 - 3)) continue;
            const inner = geo.V.filter(v => v.p > region.x0 + 8 && v.p < region.x1 - 8 && spans(v)).map(v => v.p).sort((a, b) => a - b);
            const xs = [region.x0, ...inner.filter((v, i) => i === 0 || v - inner[i - 1]! > 6), region.x1];
            // a heading on the first line ("Extra answer space:") sits above the writing area
            const top = examPaperTextLinesIn({ ...region, y1: region.y0 + pitch }, textRects).length ? region.y0 + pitch : region.y0;
            const cols = xs.slice(1).map((x1, i) => ({ x0: xs[i]!, x1, y0: top, y1: region.y1 }));
            const wide = cols.reduce((a, b) => b.x1 - b.x0 > a.x1 - a.x0 ? b : a);
            if (wide.x1 - wide.x0 < w * 0.6 || examPaperTextLinesIn(wide, textRects).length) continue;
            // numbers down the left edge are a chart's scale, and its gridlines are not writing lines
            if (textRects.filter(t => /^[\d,.\u2212-]+%?$/.test(t.str.trim()) && t.x + t.w > region.x0 - 60 && t.x + t.w <= region.x0 + 3 && t.y + t.h / 2 > region.y0 - 8 && t.y + t.h / 2 < region.y1 + 8).length >= 3) continue;
            // narrow margin columns ("Part") are allowed, but a column of row labels makes this a table
            if (cols.some(c => c !== wide && (c.x1 - c.x0 > w * 0.2 || examPaperTextLinesIn(c, textRects).length > 1))) continue;
            sheets.push({ region, boxes: [{ x0: wide.x0 + 2, y0: wide.y0 + 2, x1: wide.x1 - 2, y1: wide.y1 - 2, rowH: (region.y1 - region.y0) / rows }] });
        }
    }
    return sheets;
}

// Open ruled writing lines with no surrounding frame (older layouts, answer-book pages).
function examPaperRuledBands(H:Edge[], claimed:Rect[], ctx:FrameContext):AnswerRect[] {
    const { pageW, pageH, textRects } = ctx;
    const lines = H.filter(e => e.a2 - e.a1 >= pageW * 0.22 && !claimed.some(c => e.p >= c.y0 - 2 && e.p <= c.y1 + 2 && Math.min(e.a2, c.x1 + 3) - Math.max(e.a1, c.x0 - 3) >= 0.6 * (e.a2 - e.a1)));
    type Band={firstY:number;lastY:number;gaps:number[];n:number;x0:number;x1:number};
    const bands:Band[] = [];
    let cur:Band|null = null;
    const minGap = 12, maxGap = Math.min(80, pageH * 0.06);
    for (const ln of lines) {
        if (cur) {
            const gap = ln.p - cur.lastY;
            const overlap = Math.min(cur.x1, ln.a2) - Math.max(cur.x0, ln.a1);
            const prev = cur.gaps.length ? cur.gaps[cur.gaps.length - 1]! : null;
            if (gap >= minGap && gap <= maxGap && overlap > 0.6 * Math.min(cur.x1 - cur.x0, ln.a2 - ln.a1) && (prev === null || Math.abs(gap - prev) <= Math.max(4, prev * 0.3))) {
                cur.gaps.push(gap); cur.lastY = ln.p; cur.n++;
                cur.x0 = Math.min(cur.x0, ln.a1); cur.x1 = Math.max(cur.x1, ln.a2);
                continue;
            }
            bands.push(cur);
        }
        cur = { firstY: ln.p, lastY: ln.p, gaps: [], n: 1, x0: ln.a1, x1: ln.a2 };
    }
    if (cur) bands.push(cur);
    const out:AnswerRect[] = [];
    for (const b of bands) {
        if (b.n < 2 || (b.n === 2 && b.x1-b.x0 < pageW*.32)) continue;
        const rowGap = (b.lastY - b.firstY) / (b.n - 1);
        let top = b.firstY - rowGap * 0.92;const bottom = b.lastY + 2;
        // never run over printed text sitting above/inside the lines
        const inside = textRects.filter(t => {
            const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
            return cx > b.x0 && cx < b.x1 && cy > top && cy < bottom;
        });
        const between = inside.filter(t => t.y + t.h / 2 > b.firstY + 2);
        if (between.length > 0) continue;                  // text between the rules = a table, not writing lines
        for (const t of inside) { if (t.y + t.h < b.firstY) top = Math.max(top, t.y + t.h + 1); }
        if (bottom - top < 24) continue;
        out.push({ x0: b.x0, y0: top, x1: b.x1, y1: bottom, rowH: rowGap });
    }
    return out;
}

// "x = ________" style blanks printed as underscore characters.
function examPaperUnderscoreBlanks(textRects:TextRect[], claimedBoxes:Rect[], pageW:number):AnswerRect[] {
    const out:AnswerRect[] = [];
    const heading = /^\s*(topic\s*\d|section\s|group\s|cuid\s|part\s|comhr\u00e1|an ch\u00e9ad mh\u00edr|an dara m\u00edr)/i;
    for (const t of textRects) {
        if (!t.size) continue;
        for(const m of t.str.matchAll(/_{4,}|[.\u2026]{6,}/g)){
            // dots are narrow and an ellipsis is wide, so a dotted line is placed by character widths
            const dotted = m[0][0] !== '_';
            const em = (c:string) => /[ .,:;'!ijlI|]/.test(c) ? .24 : /[frt()[\]-]/.test(c) ? .33 : /[mwMW]/.test(c) ? .76 : c === '\u2026' ? .72 : /[A-Z\u00c0-\u00de]/.test(c) ? .58 : .48;
            const size_ = (s:string) => dotted ? [...s].reduce((n, c) => n + em(c), 0) : s.length;
            const per = t.w / Math.max(1, size_(t.str));
            const x0 = t.x + per * size_(t.str.slice(0, m.index)), w = per * size_(m[0]);
            if (w < (dotted ? 50 : 28)) continue;
            // Clip the lead-in to the preceding working grid. Even a few pixels
            // of overlap would otherwise discard this entire answer at insertion.
            const above=claimedBoxes.filter(b=>b.x1>x0&&b.x0<x0+w&&b.y1<=t.y+1);
            // a page-wide rule just before a new heading separates questions; nothing is written on it
            if (w > pageW * .6 && !t.str.replace(/[_.\u2026\s]/g,'') && textRects.some(o => o.y > t.y + 2 && o.y < t.y + 90 && heading.test(o.str))) continue;
            // start below the words printed on the line above, keeping enough height to write in
            const size=t.size!;
            const printed=textRects.filter(o=>o!==t&&/[^\s_.\u2026]/.test(o.str)&&o.x+o.w>x0+4&&o.x<x0+w-4&&o.y<t.y-size*.4&&o.y>t.y-size*2.2);
            const y1=t.y+t.size*1.2;
            const top=Math.min(y1-t.size*.95,Math.max(t.y-t.size*.45,...printed.map(o=>o.y+(o.size??o.h)*1.1)));
            const box = { x0, y0:Math.max(top,...above.map(b=>b.y1+1)), x1:x0+w, y1 };
            const hit = claimedBoxes.some(c => Math.min(c.x1, box.x1) - Math.max(c.x0, box.x0) > 6 && Math.min(c.y1, box.y1) - Math.max(c.y0, box.y0) > 0.4 * (box.y1 - box.y0));
            if (!hit) out.push(box);
        }
    }
    return out;
}

// "Income tax at 20% = €______" where the blank is a drawn underline right after the printed words.
function examPaperLineBlanks(H:Edge[], textRects:TextRect[], existing:Rect[], pageW:number, diags:Rect[]):AnswerRect[] {
    const out:AnswerRect[] = [];
    for (const e of H) {
        const len = e.a2 - e.a1;
        if (len < 36 || len > pageW * 0.86) continue;
        // lines that run into sloped ink are arrows/edges in a diagram, not underlines
        if ((diags || []).some(d => d.x1 >= e.a1 - 20 && d.x0 <= e.a2 + 20 && d.y1 >= e.p - 20 && d.y0 <= e.p + 20)) continue;
        const t = textRects.find(tr => tr.size && (tr.str.trim().length >= 4 || /[=:\u20AC\u00A3$]\s*$/.test(tr.str)) &&
            tr.x + tr.w >= e.a1 - 16 && tr.x + tr.w <= e.a1 + 8 &&
            e.p >= tr.y + tr.size * 0.9 - 3 && e.p <= tr.y + tr.size * 0.9 + 8);
        if (!t||!t.size) continue;
        // printed words standing on the line are underlined text, not a space to fill; a lone capital
        // or number labels the blank instead
        if (textRects.some(o => o !== t && /[^\s_.\u2026]/.test(o.str) && !/^\s*\(?(?:[A-Z]|\d{1,2})\)?\s*$/.test(o.str) && Math.min(o.x + o.w, e.a2 - 3) - Math.max(o.x, e.a1 + 3) > 6 && o.y + o.h / 2 < e.p && o.y + o.h / 2 > e.p - (o.size ?? o.h) * 1.1)) continue;
        const box = { x0: e.a1, y0: t.y + t.size * 0.9 - t.size * 1.1, x1: e.a2, y1: e.p + 1 };
        const hit = existing.some(c => Math.min(c.x1, box.x1) - Math.max(c.x0, box.x0) > 6 && Math.min(c.y1, box.y1) - Math.max(c.y0, box.y0) > 0.4 * (box.y1 - box.y0));
        if (!hit) out.push(box);
    }
    return out;
}

// Covers ask for an examination number, and notice pages say they are not to be used.
// Neither takes an answer, from the drawing commands or from the rendered page.
function examPaperNotForAnswers(textRects:TextRect[]) {
    const words = textRects.map(t => t.str).join(' ').replace(/\s+/g, ' ');
    if (/State Examinations Commission|Coimisi\u00fan na Scr\u00faduithe St\u00e1it/i.test(words) && /Examination Number|Centre Stamp|Stampa an Ionaid|Scr\u00faduimhir/i.test(words)) return true;
    // some covers print "Examination Number" in a font that reads as gibberish
    if (/State Examinations Commission/i.test(words) && /\b(Morning|Afternoon|Maidin|Tr\u00e1thn\u00f3na|Iarn\u00f3in)\b/i.test(words) && /\b(marks|marc)\b/i.test(words)) return true;
    return words.length < 400 && /noexaminationmaterial|leavethispageblank|page(is)?intentionally(left)?blank|donotwrite(on|in)thispage|donothandthisup|section\w+beginsonpage/i.test(words.replace(/\s+/g, ''));
}

// A printed graph: a grid with numbered axes. It is drawn on, never typed into, and its
// squares must not be read as table cells.
function examPaperGraphs(geo:Geometry, textRects:TextRect[]):Rect[] {
    const families = (edges:Edge[]) => {
        const groups:Edge[][] = [];
        for (const e of edges) {
            if (e.a2 - e.a1 < 80) continue;
            const g = groups.find(g => Math.abs(g[0]!.a1 - e.a1) < 8 && Math.abs(g[0]!.a2 - e.a2) < 8);
            if (g) g.push(e); else groups.push([e]);
        }
        return groups.filter(g => g.length >= 5).map(g => ({ at: g.map(e => e.p), from: Math.min(...g.map(e => e.p)), to: Math.max(...g.map(e => e.p)), a1: g[0]!.a1, a2: g[0]!.a2 }));
    };
    const numbers = textRects.filter(t => /^[-\u2212\u2013]?\d+([.,]\d+)?%?$/.test(t.str.trim()));
    const lined = (near:TextRect[], at:(t:TextRect)=>number) => near.some(a => near.filter(b => Math.abs(at(a) - at(b)) < 7).length >= 4);
    const out:Rect[] = [];
    const rows = families(geo.H);
    for (const v of families(geo.V)) for (const h of rows) {
        const r = { x0: Math.min(v.from, h.a1), x1: Math.max(v.to, h.a2), y0: Math.min(h.from, v.a1), y1: Math.max(h.to, v.a2) };
        if (Math.min(v.to, h.a2) - Math.max(v.from, h.a1) < (v.to - v.from) * .8 || Math.min(h.to, v.a2) - Math.max(h.from, v.a1) < (h.to - h.from) * .8) continue;
        const near = numbers.filter(t => t.x + t.w > r.x0 - 45 && t.x < r.x1 + 20 && t.y + t.h > r.y0 - 12 && t.y < r.y1 + 30);
        // an axis label sits level with its grid line; a figure in a table sits between the lines
        const level = near.filter(t => h.at.some(p => Math.abs(p - t.y - t.h / 2) < 4));
        const upright = near.filter(t => v.at.some(p => Math.abs(p - t.x - t.w / 2) < 4));
        if (lined(level, t => t.x + t.w) && lined(upright, t => t.y + t.h / 2)) out.push(r);
    }
    // a bar or line chart: only the value lines, numbered down the left and rising upwards
    for (const h of rows) {
        const scale = numbers.filter(t => t.x + t.w > h.a1 - 45 && t.x + t.w < h.a1 + 6 && h.at.some(p => Math.abs(p - t.y - t.h / 2) < 4)).sort((a, b) => a.y - b.y);
        const value = (t:TextRect) => parseFloat(t.str.trim().replace(',', '.'));
        if (scale.length >= 4 && scale.every((t, i) => !i || value(t) < value(scale[i - 1]!))) out.push({ x0: h.a1, x1: h.a2, y0: h.from, y1: h.to });
    }
    return out;
}

// Music staves: five close, equally spaced lines. Notes, slurs and lyrics drawn on them
// look like little frames, and nothing can be typed there.
function examPaperStaves(H:Edge[]):Rect[] {
    const lines = H.filter(e => e.a2 - e.a1 >= 100).sort((a, b) => a.p - b.p);
    const out:Rect[] = [];
    for (let i = 0; i < lines.length; i++) {
        const stave = [lines[i]!];
        for (let j = i + 1; j < lines.length && stave.length < 5; j++) {
            const last = stave[stave.length - 1]!, o = lines[j]!, gap = o.p - last.p;
            if (gap > 12) break;
            if (gap >= 3.5 && Math.abs(o.a1 - last.a1) < 8 && Math.abs(o.a2 - last.a2) < 8 && (stave.length < 2 || Math.abs(gap - (stave[1]!.p - stave[0]!.p)) < 1.8)) stave.push(o);
        }
        if (stave.length === 5) out.push({ x0: stave[0]!.a1, x1: stave[0]!.a2, y0: stave[0]!.p, y1: stave[4]!.p });
    }
    return out;
}

// Whole-page analysis. Pure function of the extracted geometry/text (easy to test).
function examPaperAnalysePage(page:Geometry, textRects:TextRect[], pageW:number, pageH:number) {
    const graphs = examPaperGraphs(page, textRects);
    const onGraph = (e:Edge, upright:boolean) => graphs.some(g => upright ? e.p > g.x0 - 3 && e.p < g.x1 + 3 && e.a1 > g.y0 - 8 && e.a2 < g.y1 + 8
        : e.p > g.y0 - 3 && e.p < g.y1 + 3 && e.a1 > g.x0 - 8 && e.a2 < g.x1 + 8);
    const staves = examPaperStaves(page.H);
    // stave lines are not writing rules or table rows
    const onStave = (e:Edge) => staves.some(t => e.p > t.y0 - 1 && e.p < t.y1 + 1 && e.a1 > t.x0 - 8 && e.a2 < t.x1 + 8);
    const geo:Geometry = graphs.length || staves.length ? { ...page, H: page.H.filter(e => !onGraph(e, false) && !onStave(e)), V: page.V.filter(e => !onGraph(e, true)) } : page;
    const ctx:FrameContext = { textRects, images: geo.images, curves: geo.curves, pageW, pageH, H: geo.H, V: geo.V, diags: geo.diags,frames:[] };
    const frames = examPaperFindFrames(geo.H, geo.V, pageW, pageH)
        .sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
    ctx.frames = frames;
    const accepted:Rect[] = [];        // regions already turned into boxes (children are skipped)
    const containers:Rect[] = [];      // tables / diagrams: their ruling is not a writing area
    const tables:Rect[] = [];          // containers that are full of text (data tables) or are graphs/diagrams
    const drawings:Rect[] = [...graphs];   // graphs / diagrams (sloped ink inside)
    const claimedFrames:Rect[] = [];   // frames claimed (text or tick)
    const texts:AnswerRect[] = [], checks:Rect[] = [];
    const table = examPaperTables(geo, textRects, pageW, pageH);
    const insideAccepted = (f:Rect) => {
        const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
        return accepted.some(a => cx > a.x0 && cx < a.x1 && cy > a.y0 && cy < a.y1);
    };
    const handle = (f:Rect, isCell:boolean, containerCells:number):void => {
        if (insideAccepted(f)) return;
        // the table pass has already dealt with this table's cells and the rows made of them
        const tcx = (c:Rect) => (c.x0 + c.x1) / 2, tcy = (c:Rect) => (c.y0 + c.y1) / 2;
        const covered = table.cells.filter(c => tcx(c) > f.x0 && tcx(c) < f.x1 && tcy(c) > f.y0 && tcy(c) < f.y1);
        if (covered.length >= 2 && f.y1 - f.y0 < pageH * .8 || covered.length === 1 && Math.abs(covered[0]!.x0 - f.x0) < 6 && Math.abs(covered[0]!.y0 - f.y0) < 6 && Math.abs(covered[0]!.x1 - f.x1) < 6 && Math.abs(covered[0]!.y1 - f.y1) < 6) return;
        const r = examPaperClassifyFrame(f, ctx);
        if (r.kind === 'composite') {
            containers.push(f);
            for (const k of r.kids) { texts.push({ x0: k.x0 + 2, y0: k.y0 + 2, x1: k.x1 - 2, y1: k.y1 - 2 }); accepted.push(k); }
            return;
        }
        if (r.kind === 'text') {
            if (isCell && containerCells > 8) return;       // blank cells in a big table are not answer boxes
            if (!r.field && examPaperIsTableCell(f, geo, textRects)) return;
            // a blank row/cell inside a text-filled table is data layout, not an answer area
            if (!r.field && tables.some(t => (f.x0 + f.x1) / 2 > t.x0 && (f.x0 + f.x1) / 2 < t.x1 && (f.y0 + f.y1) / 2 > t.y0 && (f.y0 + f.y1) / 2 < t.y1)) return;
            let outBoxes = r.boxes;
            {
                // Real cell dividers: every EMPTY column is its own answer cell; columns that hold text
                // are labels ("Number in the form 4^r", "Set 4"). One wide box across several cells is wrong.
                const xs = examPaperColumnSplits(f, geo.V);
                if (xs.length) {
                    const edges = [f.x0].concat(xs, [f.x1]);
                    const cols:Rect[] = [];
                    for (let i = 0; i + 1 < edges.length; i++) cols.push({ x0: edges[i]!, x1: edges[i + 1]!, y0: f.y0, y1: f.y1 });
                    const empties = cols.filter(c => c.x1 - c.x0 >= 44 && examPaperTextLinesIn(c, textRects).length === 0);
                    if (empties.length) {
                        const rowH = r.boxes[0]?.rowH??null;
                        outBoxes = empties.map(c => ({ x0: c.x0 + 2.5, y0: Math.max(f.y0 + 2, r.boxes[0]!.y0), x1: c.x1 - 2.5, y1: Math.min(f.y1 - 2, r.boxes[r.boxes.length - 1]!.y1), indent: 0, rowH }));
                    }
                }
            }
            if (r.drawBox) { tables.push(r.drawBox); drawings.push(r.drawBox); }   // nothing gets boxed on top of the drawing
            for (const bx of outBoxes) {
                const bw = bx.x1 - bx.x0, bh = bx.y1 - bx.y0;
                // an empty slot this small (next to a label) is a tick-box, not somewhere to type a sentence
                if (bw <= 60 && bh <= 60 && Math.max(bw, bh) / Math.min(bw, bh) <= 1.9) checks.push({ x0: bx.x0 - 2.5, y0: bx.y0 - 2, x1: bx.x1 + 2.5, y1: bx.y1 + 2 });
                else texts.push(bx);
            }
            // claim only the vertical span the boxes use: a band of the frame left free (e.g. a "£ ____" row
            // under the writing area) must still be able to hold its own boxes
            accepted.push(r.drawBox ? f : { x0: f.x0, x1: f.x1, y0: Math.min(...outBoxes.map(b => b.y0)) - 2, y1: Math.max(...outBoxes.map(b => b.y1)) + 2 });
            claimedFrames.push(f);
        } else if (r.kind === 'check') {
            checks.push(r.box); accepted.push(f); claimedFrames.push(f);
        } else if (r.kind === 'container' && !isCell) {
            if (f.x1 - f.x0 < pageW * 0.97 && (f.x1 - f.x0) * (f.y1 - f.y0) < pageW * pageH * 0.55) {
                containers.push(f);
                if (r.drawing) drawings.push(f);
                if (r.drawing || examPaperTextLinesIn(f, textRects).length >= 3) tables.push(f);
            }
            const cells = examPaperCellsOf(f, geo.H, geo.V);
            for (const c of cells) handle(c, true, cells.length);
        }
    };
    // A printed result prompt at the bottom of squared working paper can
    // interrupt its vertical rules. Keep the uninterrupted rows together.
    for (const f of frames) {
        if (f.x1-f.x0 < pageW*.45 || f.y1-f.y0 < 60 || insideAccepted(f)) continue;
        const crosses = geo.V.filter(v=>v.p>f.x0+2 && v.p<f.x1-2 && v.a1<=f.y0+3 && v.a2>=f.y1-3);
        if(crosses.length<10)continue;
        const pitch=(crosses.at(-1)!.p-crosses[0]!.p)/(crosses.length-1);
        if(pitch<6||pitch>35||crosses.some((v,i)=>Math.abs(v.p-crosses[0]!.p-i*pitch)>2))continue;
        const rows=geo.H.filter(h=>h.p>f.y0+2&&h.p<f.y1-2&&h.a1<=f.x0+3&&h.a2>=f.x1-3);
        if(rows.length<2||rows.some((h,i)=>Math.abs(h.p-f.y0-(i+1)*pitch)>3))continue;
        const ink=[...geo.diags,...geo.curves,...geo.images];
        if(ink.some(d=>d.x1>f.x0&&d.x0<f.x1&&d.y1>f.y0&&d.y0<f.y1))continue;
        const bottom=Math.min(f.y1,...textRects.filter(t=>t.x+t.w>f.x0&&t.x<f.x1&&t.y>f.y0&&t.y<f.y1).map(t=>t.y));
        if(bottom-f.y0<3*pitch)continue;
        accepted.push(f);
        texts.push({x0:f.x0+2,x1:f.x1-2,y0:f.y0+2,y1:bottom-2});
    }
    for (const sheet of examPaperRuledSheets(geo, textRects, pageW)) {
        if (insideAccepted(sheet.region)) continue;
        accepted.push(sheet.region); containers.push(sheet.region);
        texts.push(...sheet.boxes);
    }
    for (const f of frames) handle(f, false, 0);
    for (const box of table.boxes) texts.push(box);
    checks.push(...table.checks); containers.push(...table.regions); tables.push(...table.regions);

    const taken = (c:Rect) => accepted.some(a => (c.x0 + c.x1) / 2 > a.x0 && (c.x0 + c.x1) / 2 < a.x1 && (c.y0 + c.y1) / 2 > a.y0 && (c.y0 + c.y1) / 2 < a.y1) ||
        checks.some(k => Math.abs(k.x0 - c.x0) < 4 && Math.abs(k.y0 - c.y0) < 4);
    for (const sh of geo.smallShapes || []) {
        const c = { x0: sh.x0, y0: sh.y0, x1: sh.x1, y1: sh.y1 };
        if (taken(c) || examPaperTextLinesIn(c, textRects).length) continue;
        checks.push(c);
    }
    // tick boxes printed as a character (☐ □ ❏ ...)
    for (const t of textRects) {
        if (!/^[\s\p{Cc}]*[\u2610\u25A1\u25A2\u274F\u2750\u2751\u2752\u2B1C\u25FB\u0DB4\uF06F\uF071\uF0A8][\s\p{Cc}]*$/u.test(t.str) || !t.size) continue;
        // measured on real papers: the visible square is ~0.75 x the glyph's advance width,
        // centred horizontally, with its bottom edge on the text baseline
        // a control character after the glyph adds its advance to the width
        const gw = /\p{Cc}/u.test(t.str) ? Math.min(t.w, t.size * .6) : t.w;
        const side = Math.min(Math.max(gw * 0.75, 9), 40);
        const base = t.y + t.size * 0.9;
        const c = { x0: t.x + (gw - side) / 2, y0: base - side, x1: t.x + (gw + side) / 2, y1: base };
        if (!taken(c)) checks.push(c);
    }
    accepted.push(...table.cells);   // after printed tick squares: those may sit inside a cell
    // grid cells that slipped through as many identical touching "tick boxes" -> not tick boxes
    const keptChecks = checks.filter(c => {
        const w = c.x1 - c.x0, h = c.y1 - c.y0;
        const nb = checks.filter(o => o !== c && Math.abs((o.x1 - o.x0) - w) < 2.5 && Math.abs((o.y1 - o.y0) - h) < 2.5 &&
            ((Math.abs(o.x0 - c.x1) < 3 || Math.abs(o.x1 - c.x0) < 3) && Math.abs(o.y0 - c.y0) < 3 ||
             (Math.abs(o.y0 - c.y1) < 3 || Math.abs(o.y1 - c.y0) < 3) && Math.abs(o.x0 - c.x0) < 3)).length;
        return nb < 2;
    });

    const bands = examPaperRuledBands(geo.H, accepted.concat(containers), ctx).filter(b => !texts.some(t => Math.min(t.x1, b.x1) - Math.max(t.x0, b.x0) > 10 && Math.min(t.y1, b.y1) - Math.max(t.y0, b.y0) > 6));
    const blanks = examPaperUnderscoreBlanks(textRects, texts.concat(bands), pageW);
    const lineBlanks = examPaperLineBlanks(geo.H.filter(e => !tables.some(t => e.p >= t.y0 - 2 && e.p <= t.y1 + 2 && e.a1 >= t.x0 - 3 && e.a2 <= t.x1 + 3)), textRects, texts.concat(bands, blanks, keptChecks.map(c => ({ x0: c.x0 - 3, y0: c.y0 - 4, x1: c.x1 + 3, y1: c.y1 + 4 }))), pageW, geo.diags);
    // a "box" sitting on a photograph/diagram is part of the artwork, not a tick-box
    const finalChecks = keptChecks.filter(c => !drawings.some(d => (c.x0 + c.x1) / 2 > d.x0 && (c.x0 + c.x1) / 2 < d.x1 && (c.y0 + c.y1) / 2 > d.y0 && (c.y0 + c.y1) / 2 < d.y1)).filter(c => !geo.images.some(im => (c.x0 + c.x1) / 2 > im.x0 && (c.x0 + c.x1) / 2 < im.x1 && (c.y0 + c.y1) / 2 > im.y0 && (c.y0 + c.y1) / 2 < im.y1));
    // drop near-duplicates: when two boxes cover mostly the same area, keep the larger one
    // a gap under 18px between printed rules is layout, too small to type in
    const found = texts.filter(t => t.y1 - t.y0 >= 18).concat(bands, blanks, lineBlanks);
    // a row frame around side-by-side answer cells is not a field of its own
    const rowFrame = (w:Rect) => {
        const cells = found.filter(c => c.x1 - c.x0 < .7 * (w.x1 - w.x0) && c.x0 >= w.x0 - 8 && c.x1 <= w.x1 + 8
            && Math.min(c.y1, w.y1) - Math.max(c.y0, w.y0) > .8 * (c.y1 - c.y0) && c.y1 - c.y0 > .45 * (w.y1 - w.y0));
        return cells.some(a => cells.some(b => b.x0 >= a.x1 - 2 && b.x1 - b.x0 + a.x1 - a.x0 > .6 * (w.x1 - w.x0)));
    };
    const all = found.filter(b => !rowFrame(b)).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
    const uniqueBoxes:AnswerRect[] = [];
    for (const b of all) {
        const area = (b.x1 - b.x0) * (b.y1 - b.y0);
        const dup = uniqueBoxes.some(u => {
            const ix = Math.min(u.x1, b.x1) - Math.max(u.x0, b.x0), iy = Math.min(u.y1, b.y1) - Math.max(u.y0, b.y0);
            // overlapping boxes of one column are joined below instead, so no rows are lost
            if (Math.abs(u.x0 - b.x0) <= 8 && Math.abs(u.x1 - b.x1) <= 8) return false;
            return ix > 0 && iy > 0 && ix * iy > 0.6 * area;
        });
        if (!dup) uniqueBoxes.push(b);
    }
    // Overlapping suggestions are always one artefact of nested frames: the same column becomes one
    // box, and a different column gives up the rows already covered.
    for(let changed=true;changed;){
        changed=false;
        for(let i=0;i<uniqueBoxes.length&&!changed;i++)for(let j=i+1;j<uniqueBoxes.length&&!changed;j++){
            const a=uniqueBoxes[i]!,b=uniqueBoxes[j]!;
            const ix=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),iy=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);
            if(ix<=6||iy<=4)continue;
            changed=true;
            if(Math.abs(a.x0-b.x0)<=8&&Math.abs(a.x1-b.x1)<=8){
                uniqueBoxes[i]={...a,y0:Math.min(a.y0,b.y0),y1:Math.max(a.y1,b.y1)};uniqueBoxes.splice(j,1);
                continue;
            }
            const above=a.y0-b.y0,below=b.y1-a.y1;
            const kept=above>below?{...b,y1:a.y0-1}:{...b,y0:a.y1+1};
            if(kept.y1-kept.y0>=18&&ix>.6*(b.x1-b.x0))uniqueBoxes[j]=kept;
            else if(ix>.6*(b.x1-b.x0))uniqueBoxes.splice(j,1);
            else changed=false;
        }
    }
    // the examiner's "previous page / running" score strip is not for the candidate
    // French written papers print each answer rectangle as a picture
    const inside = (r:Rect) => textRects.some(t => t.x + t.w / 2 > r.x0 && t.x + t.w / 2 < r.x1 && t.y + t.h / 2 > r.y0 && t.y + t.h / 2 < r.y1);
    // (a strip of a drawing is crossed by its lines or laid over other pictures)
    const lone = (r:Rect) => !geo.images.some(o => o !== r && Math.min(o.x1, r.x1) - Math.max(o.x0, r.x0) > 1 && Math.min(o.y1, r.y1) - Math.max(o.y0, r.y0) > 1) &&
        !geo.V.some(e => e.p > r.x0 + 5 && e.p < r.x1 - 5 && Math.min(e.a2, r.y1) - Math.max(e.a1, r.y0) > 4) &&
        ![...geo.diags, ...geo.curves].some(o => Math.min(o.x1, r.x1) - Math.max(o.x0, r.x0) > 4 && Math.min(o.y1, r.y1) - Math.max(o.y0, r.y0) > 4);
    const worded = (r:Rect) => textRects.some(t => !/^\s*\d?[.)]?\s*$/.test(t.str) && t.x + t.w / 2 > r.x0 && t.x + t.w / 2 < r.x1 && t.y + t.h / 2 > r.y0 && t.y + t.h / 2 < r.y1);
    const slim = geo.images.filter(im => im.x1 - im.x0 >= pageW * .6 && im.y1 - im.y0 >= 28 && im.y1 - im.y0 <= 100 && !worded(im) && lone(im));
    // one question after another: printed words between one slot and the next
    const asked = (top:number, bottom:number) => textRects.some(t => t.str.trim().length >= 12 && t.y + t.h / 2 > top && t.y + t.h / 2 < bottom);
    const slots = slim.filter(a => slim.some(b => b !== a && Math.abs(a.x0 - b.x0) < 6 && Math.abs(a.x1 - b.x1) < 6 && (b.y0 - a.y1 >= 8 && asked(a.y1, b.y0) || a.y0 - b.y1 >= 8 && asked(b.y1, a.y0))));
    for (const a of slots) if (!uniqueBoxes.some(b => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 2))
        uniqueBoxes.push({ x0: a.x0 + 3, y0: a.y0 + 3, x1: a.x1 - 3, y1: a.y1 - 3 });
    const artwork=[...geo.images.filter(im => !slots.includes(im)),...drawings];
    for(const previous of textRects.filter(t=>/^\s*previous\s*$/i.test(t.str)&&t.y>pageH*.85)){
        const running=textRects.find(t=>/^\s*running\s*$/i.test(t.str)&&Math.abs(t.y-previous.y)<6&&t.x>previous.x);
        if(running)artwork.push({x0:previous.x-20,y0:previous.y-6,x1:running.x+running.w+20,y1:previous.y+48});
    }
    const shared=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
    const touches=(a:Rect,b:Rect)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>2 && Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>2;
    // on a stave only a drawn box round it, or a whole frame of blank manuscript, takes an answer
    const offStave=(b:Rect)=>!staves.some(t=>touches(t,b) && !(b.y0<=t.y0+1 && b.y1>=t.y1-1 && (b.x1-b.x0<=60 || b.y1-b.y0>=150)));
    const lapped=(a:Rect,b:AnswerRect)=>b.y1-b.y0>=24 && (b.y1-b.y0<50 || !!b.rowH) && b.x1-b.x0>=150 && shared(a,b) < .3*(b.x1-b.x0)*(b.y1-b.y0) && (a.x0 > b.x0+(b.x1-b.x0)*.6 || a.x1 < b.x0+(b.x1-b.x0)*.1);
    const padding=(a:Rect,b:AnswerRect)=>!!b.rowH && a.x1-a.x0>=(b.x1-b.x0)*.9 && geo.H.some(h=>h.a1<=b.x0+6 && h.a2>=b.x1-6 && h.p>a.y0+4 && h.p<a.y1-4 && h.p>b.y0+4 && h.p<b.y1-4) && b.rowH>=26;
    const outside=(b:AnswerRect)=>!artwork.some(a=>touches(a,b) && !(geo.images.includes(a) && (lapped(a,b) || padding(a,b)))) && offStave(b);
    // a tick box often sits right against the picture it is for: only one mostly inside is part of it
    const clear=(c:Rect)=>!geo.images.some(a=>!slots.includes(a) && shared(a,c) > .5*(c.x1-c.x0)*(c.y1-c.y0)) && !drawings.some(a=>touches(a,c)) && offStave(c);
    // a small lone box in the bottom margin is a mark or page-number stamp
    const margin=(b:Rect)=>b.y0>pageH*.9&&b.x1-b.x0<pageW*.2&&!textRects.some(t=>t.y<b.y1&&t.y+t.h>b.y0&&t.x<b.x1+60&&t.x+t.w>b.x0-60);
    const ticks = finalChecks.filter(clear);
    // tick squares placed as small pictures: alone, blank of text, and not the key to a map or chart
    if (/\btick\b|\u2713|\u2714|\uF0FC|cuir tic/i.test(textRects.map(t => t.str).join(' '))) for (const icon of geo.icons) {
        const near = { x0: icon.x0 - 6, y0: icon.y0 - 6, x1: icon.x1 + 6, y1: icon.y1 + 6 };
        if (inside(icon) || [...geo.images, ...geo.icons].some(o => !(Math.abs(o.x0 - icon.x0) < 2 && Math.abs(o.y0 - icon.y0) < 2) && shared(o, near) > 0)) continue;
        if (textRects.some(t => t.x > icon.x1 - 2 && t.x < icon.x1 + 14 && t.y < icon.y1 && t.y + t.h > icon.y0 ||
            t.y > icon.y1 - 2 && t.y < icon.y1 + 14 && t.x < icon.x1 && t.x + t.w > icon.x0)) continue;
        if (!ticks.some(c => shared(c, icon) > 0)) ticks.push(icon);
    }
    return { texts: uniqueBoxes.filter(outside).filter(b=>!margin(b)), checks: ticks };
}


/** Return ordinary legacy-compatible field geometry, without generating IDs or
 * modifying any draft. Any unsupported/oversized page fails independently. */
// Ruled lines of one answer can come through as a stack of one-line frames: type them as one area.
function examPaperJoinLines(texts:AnswerRect[], words:TextRect[]) {
    const out:AnswerRect[] = [], line = (r:AnswerRect) => r.y1 - r.y0 <= 50, lines = new Map<AnswerRect,number>();
    // words printed level with a box, to either side, make it a table row of its own
    words = words.filter(w => !/^[_.\u2026\s]*$/.test(w.str));
    const beside = (r:Rect) => words.some(w => w.str.trim() && (w.x + w.w <= r.x0 + 2 || w.x >= r.x1 - 2) && w.y + w.h / 2 > r.y0 && w.y + w.h / 2 < r.y1);
    for (const t of [...texts].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
        const up = !t.indent && !t.rowH && line(t) && !beside(t) && out.find(o => lines.has(o) && !beside({ x0: o.x0, x1: o.x1, y0: o.y1 - (o.y1 - o.y0) / lines.get(o)!, y1: o.y1 }) && Math.abs(o.x0 - t.x0) < 3 && Math.abs(o.x1 - t.x1) < 3 && t.y0 - o.y1 > -2 && t.y0 - o.y1 <= 8 &&
            !words.some(w => w.str.trim() && w.x + w.w > o.x0 && w.x < o.x1 && w.y + w.h / 2 > o.y1 - 6 && w.y + w.h / 2 < t.y1));
        if (up) { up.y1 = t.y1; lines.set(up, lines.get(up)! + 1); up.rowH = (up.y1 - up.y0) / lines.get(up)!; continue; }
        const copy = { ...t };
        out.push(copy);
        if (!t.rowH && line(t)) lines.set(copy, 1);
    }
    return out;
}

// Only one of two overlapping suggestions is ever placed, so make room for both: a small
// tick inside a writing area goes, and writing areas are trimmed until they clear each other.
function examPaperSeparate(checks:Rect[], texts:AnswerRect[]) {
    const area = (r:Rect) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
    const meet = (a:Rect, b:Rect) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0;
    const out = texts.map(t => ({ ...t })).sort((a, b) => a.y0 - b.y0);
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
        const a = out[i]!, b = out[j]!;
        if (!meet(a, b)) continue;
        const shared = Math.min(a.y1, b.y1) - b.y0, low = Math.min(a.y1 - a.y0, b.y1 - b.y0);
        // neighbouring lines that just touch, or a small answer slot set into the foot of a bigger area
        if (shared <= low * .45 || area(b) < area(a) * .25 && b.y0 - a.y0 > (a.y1 - a.y0) * .5) a.y1 = b.y0 - 1;
    }
    return { texts: out, checks: checks.filter(c => !out.some(t => area(c) < area(t) * .08 && meet(c, t))) };
}

export async function detectPageFields(rawPage:unknown, OPS:Operators, pageNumber:number, policy?:{allowRaster:boolean}):Promise<DetectedPaperField[]> {
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 1000 || !OPS || !Number.isInteger(OPS.constructPath)) throw Error('PDF detection is unavailable.');
    const page=pagePort(rawPage);
    const viewport=viewportPort(page.getViewport({scale:1.4}));
    const geo = await examPaperReadPageGeometry(page, viewport, OPS);
    if ([geo.H, geo.V, geo.images, geo.curves, geo.smallShapes, geo.diags].some(a => a.length > 3000)) throw Error('Page geometry is too complex.');
    const text = await examPaperReadPageText(page, viewport);
    // A normal embedded picture must never be treated as a scanned sheet.
    // A single full-page image, however, may be the only source of rules.
    if(policy)policy.allowRaster=!geo.images.length||geo.images.every(im=>
        im.x1-im.x0>=viewport.width*.85&&im.y1-im.y0>=viewport.height*.85);
    if(examPaperNotForAnswers(text)){
        if(policy)policy.allowRaster=false;
        return [];
    }
    if(/do not write (?:on (?:this|the) page|in this (?:space|area))|ná scríobh ar an leathanach/i.test(text.map(t=>t.str).join(' ').replace(/\s+/g,' '))&&text.length<35){
        if(policy)policy.allowRaster=false;
        return [];
    }
    let found:ReturnType<typeof examPaperAnalysePage>;
    // staves are not writing rules, so the rendered page must not be read for them either
    if (policy && examPaperStaves(geo.H).length) policy.allowRaster = false;
    try { found = examPaperAnalysePage(geo, text, viewport.width, viewport.height); }
    catch (error) {
        // too much ruling to pair up from the drawing commands (dense forms, hidden lines):
        // the rendered page can still be read, photographs on it or not
        if (policy) policy.allowRaster = true;
        throw error;
    }
    const fields:MutableField[] = [];
    const percent = (v:number, size:number) => round2(Math.max(0, Math.min(100, v / size * 100)));
    const add = (type:DetectedPaperField['type'], rect:AnswerRect) => {
        if (![rect.x0, rect.x1, rect.y0, rect.y1].every(Number.isFinite)) return;
        const x0 = Math.max(0, rect.x0), y0 = Math.max(0, rect.y0);
        const x1 = Math.min(viewport.width, rect.x1), y1 = Math.min(viewport.height, rect.y1);
        if (x1 - x0 < (type === 'text' ? 24 : 4) || y1 - y0 < (type === 'text' ? 12 : 4)) return;
        const x = percent(x0, viewport.width), y = percent(y0, viewport.height);
        const w = round2(percent(x1, viewport.width) - x), h = round2(percent(y1, viewport.height) - y);
        if (w <= 0 || h <= 0) return;
        const field:MutableField = { type, page: 'pdf-' + pageNumber, x, y, w, h };
        if (type === 'text' && finite(rect.indent) && rect.indent > 2) field.ind = Math.min(100, round2(rect.indent / (x1 - x0) * 100));
        if (type === 'text' && finite(rect.rowH) && rect.rowH > 0) field.lh = Math.min(100, round2(rect.rowH / (y1 - y0) * 100));
        fields.push(field);
    };
    const separated = examPaperSeparate(found.checks, examPaperJoinLines(found.texts, text));
    for (const rect of separated.checks) add('checkbox', rect);
    for (const rect of separated.texts) add('text', rect);
    if (fields.length > 500) throw Error('Too many candidate answer fields.');
    return fields;
}
