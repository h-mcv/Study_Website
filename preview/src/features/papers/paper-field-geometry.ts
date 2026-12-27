/** Native port of the established SEC geometry detector. Keep rollback code
 * separate, and validate data at the PDF.js boundary before using its operators. */
type Point=[number,number];
type Matrix=[number,number,number,number,number,number];
type Rect={x0:number;y0:number;x1:number;y1:number};
type AnswerRect=Rect&{indent?:number;rowH?:number|null};
type Edge={a1:number;a2:number;p:number;wd:number;dashed?:boolean};
type TextRect={x:number;y:number;w:number;h:number;str:string;size?:number};
type TextLine={left:number;right:number;top:number;bottom:number;cy:number;chars:number;text:string};
type Geometry={H:Edge[];V:Edge[];images:Rect[];curves:Rect[];smallShapes:Rect[];diags:Rect[]};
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

async function examPaperReadPageGeometry(page:PdfGeometryPage, viewport:Viewport, OPS:Operators):Promise<Geometry> {
    const { fnArray, argsArray } = normalizeOperatorList(await page.getOperatorList(), OPS);

    let ctm:Matrix = [1, 0, 0, 1, 0, 0];
    let dashed = false;
    let lineW = 1;
    const stack:{ctm:Matrix;dashed:boolean;lineW:number}[] = [];
    const rawH:Edge[] = [], rawV:Edge[] = [], images:Rect[] = [], curves:Rect[] = [], smallShapes:Rect[] = [], diags:Rect[] = [];
    let path:Path[] = [];
    let cur:PathStroke|null = null;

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
    const paint = (fill:boolean, stroke:boolean) => {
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
            if (sp.curveBox && (sp.curveBox.x1 - sp.curveBox.x0 >= 6 || sp.curveBox.y1 - sp.curveBox.y0 >= 6)) curves.push(sp.curveBox);
            // rounded-corner tick boxes: a small closed outline made of lines + curves
            if (sp.curveBox && sp.closed && stroke && !fill) {
                const bb = bboxOf(pts), bw = bb.x1 - bb.x0, bh = bb.y1 - bb.y0;
                if (bw >= 10 && bh >= 10 && bw <= 58 && bh <= 58 && Math.max(bw, bh) / Math.min(bw, bh) <= 1.9) smallShapes.push(bb);
            }
            const swd = stroke ? strokeW() : 1.2;
            for (let i = 1; i < pts.length; i++) addSeg(pts[i - 1]!, pts[i]!, swd);
            if (sp.closed && pts.length > 2) addSeg(pts[pts.length - 1]!, pts[0]!, swd);
            // a filled thin polygon (4-5 points) is also just a line
            if (fill && !stroke && pts.length >= 4 && pts.length <= 5 && !sp.curveBox) {
                const b = bboxOf(pts);
                if (b.y1 - b.y0 < 2.6 && b.x1 - b.x0 >= 4) rawH.push({ a1: b.x0, a2: b.x1, p: (b.y0 + b.y1) / 2, dashed, wd: Math.max(0.3, b.y1 - b.y0) });
                else if (b.x1 - b.x0 < 2.6 && b.y1 - b.y0 >= 4) rawV.push({ a1: b.y0, a2: b.y1, p: (b.x0 + b.x1) / 2, dashed, wd: Math.max(0.3, b.x1 - b.x0) });
            }
        }
        path = []; cur = null;
    };
    const pushImage = () => {
        const c = [dev(0, 0), dev(1, 0), dev(1, 1), dev(0, 1)];
        const b = bboxOf(c);
        // pictures only: very thin strips are line/shadow graphics, not artwork
        if (b.x1 - b.x0 >= 30 && b.y1 - b.y0 >= 30) images.push(b);
    };

    for (let i = 0; i < fnArray.length; i++) {
        const fn = fnArray[i], args = argsArray[i];
        switch (fn) {
            case OPS.save: stack.push({ ctm: [...ctm], dashed, lineW }); break;
            case OPS.restore: { const s = stack.pop(); if (s) { ctm = s.ctm; dashed = s.dashed; lineW = s.lineW; } break; }
            case OPS.setLineWidth: {const widths=numbers(args,1);if(widths.length!==1)throw Error('Invalid PDF line width.');lineW=widths[0]!;break;}
            case OPS.transform: ctm = examPaperMulMatrix(ctm, matrix(args)); break;
            // Form XObjects carry their own matrix; pdf.js applies it as save+transform.
            case OPS.paintFormXObjectBegin:
                stack.push({ ctm: [...ctm], dashed, lineW });
                if (Array.isArray(args)&&args[0]) ctm = examPaperMulMatrix(ctm, matrix(args[0]));
                break;
            case OPS.paintFormXObjectEnd: { const s = stack.pop(); if (s) { ctm = s.ctm; dashed = s.dashed; lineW = s.lineW; } break; }
            case OPS.setDash: dashed = Array.isArray(args)&&args[0]!=null&&numbers(args[0]).length>0; break;
            case OPS.paintImageXObject: case OPS.paintInlineImageXObject:
            case OPS.paintImageMaskXObject: case OPS.paintImageXObjectRepeat:
            case OPS.paintJpegXObject: pushImage(); break;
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
        images, curves, smallShapes, diags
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

// A table column whose body cells are ALL blank (e.g. the "Letter" column of a matching table) is an
// answer column: one box per cell. Columns that are only partly blank are layout, not answers.
function examPaperAnswerColumns(_f:Rect, allCells:Rect[], textRects:TextRect[]):(Rect&{cell:Rect})[] {
    // gaps between double borders are not columns or rows
    const cells = allCells.filter(c => c.x1 - c.x0 >= 16 && c.y1 - c.y0 >= 12);
    const ys = [...new Set(cells.map(c => Math.round(c.y0)))].sort((a, b) => a - b);
    if (ys.length < 2) return [];
    const rows = ys.map(y => cells.filter(c => Math.abs(c.y0 - y) < 3));
    const header = rows[0]!;
    // a real table: the top row has printed text in every column (header), e.g. "Term | Letter"
    const text = (c:Rect) => examPaperTextLinesIn(c, textRects).length > 0;
    // the corners above row numbers and row labels are often left blank
    const labelled = header.findIndex(text);
    if (header.length < 2 || labelled < 0 || !header.slice(labelled).every(text) || header.length - labelled < 2 && labelled === 0) return [];
    const out:(Rect&{cell:Rect})[] = [];
    for (const ref of rows[1]!) {
        const centre = (ref.x0 + ref.x1) / 2;
        if (centre < header[labelled]!.x0) continue;
        let body = rows.slice(1).map(r => r.find(c => c.x0 < centre && c.x1 > centre)).filter((c):c is Rect=>!!c);
        // a worked example fills one end row; the other rows are still to be answered
        if (body.length >= 3 && text(body[0]!)) body = body.slice(1);
        else if (body.length >= 3 && text(body[body.length - 1]!)) body = body.slice(0, -1);
        if (!body.length || body.some(text)) continue;
        // the same rows must hold text somewhere else, otherwise it's just an empty table region
        const rowHasText = body.every(c => cells.some(o => Math.abs(o.y0 - c.y0) < 3 && Math.abs(o.x0 - c.x0) > 3 && text(o)));
        if (!rowHasText) continue;
        if (body.length < 2 && (body[0]!.y1 - body[0]!.y0) < 24) continue;
        for (const c of body) {
            if (c.x1 - c.x0 < 26 || c.y1 - c.y0 < 14) continue;
            out.push({ x0: c.x0 + 2.5, y0: c.y0 + 2, x1: c.x1 - 2.5, y1: c.y1 - 2, cell: c });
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
    if (fw * fh > pageW * pageH * 0.55) return { kind: 'container' };   // page border / big layout box

    // a graph's axes: rows/columns of bare numbers hugging the left or bottom edge => a draw-here area
    const num = (t:TextRect) => /^[-\u2212\u2013]?\d+([.,]\d+)?%?$/.test(t.str.trim());
    const leftNums = textRects.filter(t => num(t) && t.x + t.w > f.x0 - 40 && t.x + t.w <= f.x0 + 2 && t.y + t.h / 2 > f.y0 - 8 && t.y + t.h / 2 < f.y1 + 8).length;
    const botNums = textRects.filter(t => num(t) && t.y >= f.y1 - 2 && t.y < f.y1 + 30 && t.x + t.w / 2 > f.x0 - 8 && t.x + t.w / 2 < f.x1 + 8).length;
    if (leftNums >= 3 || botNums >= 3) return { kind: 'container', drawing: true };

    // "( , )" style coordinate/answer slots: brackets and commas are not text to type around
    const lines = examPaperTextLinesIn(f, textRects).filter(l => !/^[\s()[\]{}.,;:\-\u2212|/]+$/.test(l.text));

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

    // pre-drawn artwork inside the frame (a diagram/graph with a picture or curves)
    const imgArea = images.reduce((s, im) => {
        const ix = Math.min(im.x1, f.x1) - Math.max(im.x0, f.x0), iy = Math.min(im.y1, f.y1) - Math.max(im.y0, f.y0);
        return s + (ix > 0 && iy > 0 ? ix * iy : 0);
    }, 0);
    if (imgArea > fw * fh * 0.12) return { kind: 'container' };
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
    for (const im of images) {
        if (im.x1 < f.x0 + 2 || im.x0 > f.x1 - 2 || im.y1 < f.y0 + 2 || im.y0 > f.y1 - 2) continue;
        blocks.push({ top: Math.max(f.y0, im.y0), bottom: Math.min(f.y1, im.y1), left: im.x0, right: im.x1, chars: 99, text: '' });
    }
    if (drawBox) blocks.push({ top: Math.max(f.y0, drawBox.y0), bottom: Math.min(f.y1, drawBox.y1), left: drawBox.x0, right: drawBox.x1, chars: 99, text: '' });
    if (blocks.length > 6) return { kind: 'container' };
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
        for(const m of t.str.matchAll(/_{4,}/g)){
            const per = t.w / Math.max(1, t.str.length);
            const x0 = t.x + per * m.index, w = per * m[0].length;
            if (w < 28) continue;
            // Clip the lead-in to the preceding working grid. Even a few pixels
            // of overlap would otherwise discard this entire answer at insertion.
            const above=claimedBoxes.filter(b=>b.x1>x0&&b.x0<x0+w&&b.y1<=t.y+1);
            // a page-wide rule just before a new heading separates questions; nothing is written on it
            if (w > pageW * .6 && !t.str.replace(/[_\s]/g,'') && textRects.some(o => o.y > t.y + 2 && o.y < t.y + 90 && heading.test(o.str))) continue;
            // start below the words printed on the line above, keeping enough height to write in
            const size=t.size!;
            const printed=textRects.filter(o=>o!==t&&/[^\s_]/.test(o.str)&&o.x+o.w>x0+4&&o.x<x0+w-4&&o.y<t.y-size*.4&&o.y>t.y-size*2.2);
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
    return words.length < 400 && /no examination material|leave this page blank|page (is )?intentionally (left )?blank|do not write (on|in) this page|do not hand this up|section \w+ begins on page/i.test(words);
}

// Whole-page analysis. Pure function of the extracted geometry/text (easy to test).
function examPaperAnalysePage(geo:Geometry, textRects:TextRect[], pageW:number, pageH:number) {
    const ctx:FrameContext = { textRects, images: geo.images, curves: geo.curves, pageW, pageH, H: geo.H, V: geo.V, diags: geo.diags,frames:[] };
    const frames = examPaperFindFrames(geo.H, geo.V, pageW, pageH)
        .sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
    ctx.frames = frames;
    const accepted:Rect[] = [];        // regions already turned into boxes (children are skipped)
    const containers:Rect[] = [];      // tables / diagrams: their ruling is not a writing area
    const tables:Rect[] = [];          // containers that are full of text (data tables) or are graphs/diagrams
    const drawings:Rect[] = [];        // graphs / diagrams (sloped ink inside)
    const tableRegions:Rect[] = [];    // whole tables already examined for answer columns
    const claimedFrames:Rect[] = [];   // frames claimed (text or tick)
    const texts:AnswerRect[] = [], checks:Rect[] = [];
    const insideAccepted = (f:Rect) => {
        const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
        return accepted.some(a => cx > a.x0 && cx < a.x1 && cy > a.y0 && cy < a.y1);
    };
    const handle = (f:Rect, isCell:boolean, containerCells:number):void => {
        if (insideAccepted(f)) return;
        if (!isCell && !tableRegions.some(t => f.x0 >= t.x0 - 3 && f.x1 <= t.x1 + 3 && f.y0 >= t.y0 - 3 && f.y1 <= t.y1 + 3)) {
            // A table with a printed header row and a column that is blank in every body row (a matching
            // table's "Letter" column, a row of cells to fill in): box those cells and nothing else.
            const tcells = examPaperCellsOf(f, geo.H, geo.V);
            if (tcells.length >= 4) {
                const acs = examPaperAnswerColumns(f, tcells, textRects);
                if (acs.length) {
                    for (const ac of acs) { texts.push({ x0: ac.x0, y0: ac.y0, x1: ac.x1, y1: ac.y1 }); accepted.push(ac.cell); }
                    tableRegions.push(f);
                    return;
                }
                if (examPaperTextLinesIn(f, textRects).length >= 3) tableRegions.push(f);   // a table: its slices are not tables of their own
            }
        }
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

    const taken = (c:Rect) => accepted.some(a => (c.x0 + c.x1) / 2 > a.x0 && (c.x0 + c.x1) / 2 < a.x1 && (c.y0 + c.y1) / 2 > a.y0 && (c.y0 + c.y1) / 2 < a.y1) ||
        checks.some(k => Math.abs(k.x0 - c.x0) < 4 && Math.abs(k.y0 - c.y0) < 4);
    for (const sh of geo.smallShapes || []) {
        const c = { x0: sh.x0, y0: sh.y0, x1: sh.x1, y1: sh.y1 };
        if (taken(c) || examPaperTextLinesIn(c, textRects).length) continue;
        checks.push(c);
    }
    // tick boxes printed as a character (☐ □ ❏ ...)
    for (const t of textRects) {
        if (!/^[\s\p{Cc}]*[\u2610\u25A1\u25A2\u274F\u2750\u2751\u2752\u2B1C\u25FB\u0DB4][\s\p{Cc}]*$/u.test(t.str) || !t.size) continue;
        // measured on real papers: the visible square is ~0.75 x the glyph's advance width,
        // centred horizontally, with its bottom edge on the text baseline
        // a control character after the glyph adds its advance to the width
        const gw = /\p{Cc}/u.test(t.str) ? Math.min(t.w, t.size * .6) : t.w;
        const side = Math.min(Math.max(gw * 0.75, 9), 40);
        const base = t.y + t.size * 0.9;
        const c = { x0: t.x + (gw - side) / 2, y0: base - side, x1: t.x + (gw + side) / 2, y1: base };
        if (!taken(c)) checks.push(c);
    }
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
    const artwork=[...geo.images,...drawings];
    for(const previous of textRects.filter(t=>/^\s*previous\s*$/i.test(t.str)&&t.y>pageH*.85)){
        const running=textRects.find(t=>/^\s*running\s*$/i.test(t.str)&&Math.abs(t.y-previous.y)<6&&t.x>previous.x);
        if(running)artwork.push({x0:previous.x-20,y0:previous.y-6,x1:running.x+running.w+20,y1:previous.y+48});
    }
    const outside=(b:Rect)=>!artwork.some(a=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>2 &&
        Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>2);
    // a small lone box in the bottom margin is a mark or page-number stamp
    const margin=(b:Rect)=>b.y0>pageH*.9&&b.x1-b.x0<pageW*.2&&!textRects.some(t=>t.y<b.y1&&t.y+t.h>b.y0&&t.x<b.x1+60&&t.x+t.w>b.x0-60);
    return { texts: uniqueBoxes.filter(outside).filter(b=>!margin(b)), checks: finalChecks.filter(outside) };
}


/** Return ordinary legacy-compatible field geometry, without generating IDs or
 * modifying any draft. Any unsupported/oversized page fails independently. */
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
    for (const rect of found.checks) add('checkbox', rect);
    for (const rect of found.texts) add('text', rect);
    if (fields.length > 500) throw Error('Too many candidate answer fields.');
    return fields;
}
