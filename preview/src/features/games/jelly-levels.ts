type Mask=(x:number,y:number)=>string|null;
type Level={id:string;title:string;colors:Record<string,string>;build:(size:number)=>(string|null)[][]};
// Original legacy Jelly Busters level masks and palettes.
function jbMaskGrid(size:number, fn:Mask) { const g = [];
                for (let row = 0; row < size; row++) { const r = [];
                    for (let col = 0; col < size; col++) { const x = (col - (size - 1) / 2) / (size / 2),
                            y = (row - (size - 1) / 2) / (size / 2);
                        r.push(fn(x, y)); }
                    g.push(r); }
                return g; }
            function jbNear(x:number, y:number, pts:number[][], r:number) { for (let i = 0; i < pts.length; i++) if (Math.hypot(x-pts[i]![0]!, y-pts[i]![1]!) < r) return true; return false; }
            function jbNearIndex(x:number, y:number, pts:number[][], r:number) { for (let i = 0; i < pts.length; i++) if (Math.hypot(x-pts[i]![0]!, y-pts[i]![1]!) < r) return i; return -1; }
            function jbChecker(x:number, y:number, n:number, a:string, b:string) { const cx = Math.floor((x+1)/2*n), cy = Math.floor((y+1)/2*n); return (cx+cy) % 2 === 0 ? a : b; }
            function jbWithBg(shapeFn:Mask, bgFn:Mask):Mask { return (x, y) => shapeFn(x, y) || bgFn(x, y); }
            function jbWedge(x:number, y:number) { const dx = x, dy = y - 0.85, rad = Math.hypot(dx, dy),
                    ang = Math.atan2(dy, dx) * 180 / Math.PI;
                if (ang < -150 || ang > -30 || rad > 1.55) return null;
                return rad / 1.55; }
            function jbInTri(px:number, py:number, p0:number[], p1:number[], p2:number[]) { const s = (a:number[],b:number[],c:number[]) => (a[0]!-c[0]!)*(b[1]!-c[1]!) - (b[0]!-c[0]!)*(a[1]!-c[1]!);
                const d1 = s([px,py],p0,p1), d2 = s([px,py],p1,p2), d3 = s([px,py],p2,p0);
                return !((d1<0||d2<0||d3<0) && (d1>0||d2>0||d3>0)); }
            const JB_WATERMELON_SEEDS = [[-0.25,0.3],[0.15,0.25],[-0.05,0.5],[0.3,0.5],[-0.35,0.6],[0.05,0.65],[0.35,0.15],[-0.15,0.1]];
            const JB_WATERMELON_HI = [[-0.3,0.35],[0.25,0.55]];
            const JB_PIZZA_PEPPERONI = [[-0.3,0.3],[0.25,0.35],[0,0.5],[-0.15,0.6],[0.3,0.6],[-0.35,0.15]];
            const JB_PIZZA_PEPPER = [[0.1,0.2],[-0.2,0.45]];
            const JB_PIZZA_MUSHROOM = [[0.35,0.45],[-0.05,0.15]];
            const JB_PIZZA_OLIVES = [[0.2,0.55],[-0.3,0.5],[0.05,0.3]];
            const JB_PIZZA_BASIL = [[-0.1,0.35],[0.25,0.5]];
            const JB_PIZZA_CHEESE = [[-0.25,0.25],[0.15,0.4],[0.3,0.2]];
            const JB_ROCKET_STARS = [[-0.7,-0.8],[0.6,-0.7],[-0.5,-0.4],[0.75,-0.2],[-0.8,0.1],[0.5,0.5],[-0.6,0.7],[0.8,0.8],[-0.3,-0.9],[0.2,-0.85],[-0.85,0.5],[0.85,-0.5],[0.15,0.85],[-0.2,0.3]];
            const JB_BFLY_SPOTS = [[0.55,-0.2],[0.35,0.05]];
            const JB_BFLY_SPOTS_L = JB_BFLY_SPOTS.map(([x,y]) => [-x!,y!]);
            const JB_BFLY_SPOT2 = [0.42,0.4];
            const JB_BFLY_FLOWERS = [[-0.75,0.5],[0.7,0.6],[-0.6,0.75],[0.55,0.8]];
            const JB_DONUT_SPRINKLES = [[-0.4,-0.35],[-0.15,-0.5],[0.1,-0.4],[0.35,-0.3],[-0.3,-0.15],[0.25,-0.55],[0,-0.2],[0.45,-0.1],[-0.5,0.0],[0.2,-0.1],[-0.1,-0.55],[0.4,0.05]];
            const JB_DONUT_SPRINKLE_KEY = ['SP1','SP2','SP3','SP4','SP1','SP2','SP3','SP4','SP1','SP2','SP3','SP4'];

            export const JB_LEVELS:Level[] = [
                { id: 'watermelon', title: 'Watermelon Wedge',
                    colors: { G2: '#1b4332', G1: '#40916c', G3: '#74c69d', W: '#f1faee', HI: '#ff8fa3', R: '#e5383b', K: '#1a1a1a', K2: '#3d2b1f', BG1: '#fff3e0', BG2: '#ffd6a5' },
                    build: size => jbMaskGrid(size, jbWithBg((x, y) => { const rad = jbWedge(x, y); if (rad === null) return null;
                        if (rad > 0.92) return 'G2'; if (rad > 0.84) return 'G1'; if (rad > 0.76) return 'G3'; if (rad > 0.68) return 'W';
                        const si = jbNearIndex(x, y, JB_WATERMELON_SEEDS, 0.045); if (si >= 0) return si % 2 === 0 ? 'K' : 'K2';
                        if (jbNear(x, y, JB_WATERMELON_HI, 0.1)) return 'HI'; return 'R'; },
                        (x, y) => jbChecker(x, y, 8, 'BG1', 'BG2'))) },
                { id: 'pizza', title: 'Pizza Slice',
                    colors: { C2: '#8a5a2b', C1: '#e3a857', Y: '#ffd60a', Y2: '#ffe066', P: '#c1121f', M: '#8d6e63', G: '#40916c', BL: '#2d6a4f', O: '#1a1a1a', BG1: '#ffffff', BG2: '#e63946' },
                    build: size => jbMaskGrid(size, jbWithBg((x, y) => { const rad = jbWedge(x, y); if (rad === null) return null;
                        if (rad > 0.9) return 'C2'; if (rad > 0.8) return 'C1';
                        if (jbNear(x, y, JB_PIZZA_PEPPERONI, 0.09)) return 'P';
                        if (jbNear(x, y, JB_PIZZA_OLIVES, 0.045)) return 'O';
                        if (jbNear(x, y, JB_PIZZA_PEPPER, 0.06)) return 'G';
                        if (jbNear(x, y, JB_PIZZA_MUSHROOM, 0.06)) return 'M';
                        if (jbNear(x, y, JB_PIZZA_BASIL, 0.05)) return 'BL';
                        if (jbNear(x, y, JB_PIZZA_CHEESE, 0.07)) return 'Y2';
                        return 'Y'; },
                        (x, y) => jbChecker(x, y, 8, 'BG1', 'BG2'))) },
                { id: 'rocket', title: 'Rocket Ship',
                    colors: { N: '#e63946', B: '#f1faee', RV: '#6c757d', WR: '#1d3557', GL: '#48cae4', S: '#7209b7', F: '#fb6f92', FL1: '#ffd60a', FL2: '#fb8500', FL3: '#d00000', SKY: '#03071e', STAR: '#ffffff', STAR2: '#f4a261', MOON: '#adb5bd' },
                    build: size => jbMaskGrid(size, jbWithBg((x, y) => {
                        if (y >= -0.85 && y < -0.4) { const t = (y + 0.85) / 0.45; return Math.abs(x) <= 0.32 * t ? 'N' : null; }
                        if (jbInTri(x,y,[0.32,0.30],[0.32,0.58],[0.68,0.62])) return 'F';
                        if (jbInTri(x,y,[-0.32,0.30],[-0.32,0.58],[-0.68,0.62])) return 'F';
                        if (y >= 0.55) { const t = (y - 0.55) / 0.35; if (t > 1) return null;
                            if (Math.abs(x) <= 0.22 * (1-t)) return t < 0.35 ? 'FL1' : t < 0.7 ? 'FL2' : 'FL3'; return null; }
                        if (Math.abs(x) <= 0.32 && y >= -0.4 && y < 0.55) {
                            if (y > 0.14 && y < 0.22) return 'S';
                            if (jbNear(x, y, [[-0.18,-0.32],[0.18,-0.32]], 0.05)) return 'RV';
                            const d = Math.hypot(x, y+0.05); if (d < 0.17) return d < 0.14 ? 'GL' : 'WR';
                            return 'B'; }
                        return null; },
                        (x, y) => { if (Math.hypot(x-0.6, y+0.6) < 0.15) return 'MOON';
                            const si = jbNearIndex(x, y, JB_ROCKET_STARS, 0.045); if (si >= 0) return si % 2 === 0 ? 'STAR' : 'STAR2';
                            return 'SKY'; })) },
                { id: 'butterfly', title: 'Butterfly',
                    colors: { BD: '#22223b', RIM: '#3a0ca3', WING: '#4361ee', SPOT1: '#f9c74f', SPOTC: '#ffffff', WING2: '#2a9d8f', SPOT2: '#f72585', SKY1: '#90e0ef', SKY2: '#95d5b2', FLOWER: '#ff9770', CLOUD: '#caf0f8' },
                    build: size => jbMaskGrid(size, jbWithBg((x, y) => {
                        if (Math.abs(x) <= 0.055 && y >= -0.55 && y <= 0.6) return 'BD';
                        if (jbNear(x,y,[[-0.1,-0.62],[0.1,-0.62]],0.045)) return 'BD';
                        for (const side of [-1,1]) { const spots = side < 0 ? JB_BFLY_SPOTS_L : JB_BFLY_SPOTS;
                            const ux=(x-side*0.5)/0.48, uy=(y+0.12)/0.42, uEdge = ux*ux+uy*uy;
                            if (x*side >= 0.03 && uEdge <= 1) { if (uEdge > 0.72) return 'RIM';
                                if (jbNear(x,y,spots,0.045)) return 'SPOTC'; if (jbNear(x,y,spots,0.09)) return 'SPOT1'; return 'WING'; }
                            const lx=(x-side*0.4)/0.34, ly=(y-0.38)/0.28, lEdge = lx*lx+ly*ly;
                            if (x*side >= 0.03 && lEdge <= 1) { if (lEdge > 0.7) return 'RIM';
                                if (jbNear(x,y,[[side*JB_BFLY_SPOT2[0]!,JB_BFLY_SPOT2[1]!]],0.08)) return 'SPOT2'; return 'WING2'; } }
                        return null; },
                        (x, y) => { if (y > 0.55) { if (jbNear(x, y, JB_BFLY_FLOWERS, 0.06)) return 'FLOWER'; return 'SKY2'; }
                            if (jbNear(x, y, [[-0.6,-0.7],[0.65,-0.75]], 0.14)) return 'CLOUD'; return 'SKY1'; })) },
                { id: 'donut', title: 'Sprinkle Donut',
                    colors: { ICE1: '#ff8fa3', ICE2: '#ff477e', D1: '#e3a857', D2: '#c17817', SP1: '#ffd60a', SP2: '#48cae4', SP3: '#06d6a0', SP4: '#9b5de5', PLATE: '#e9ecef', BG1: '#fff0f3', BG2: '#ffc2d1' },
                    build: size => jbMaskGrid(size, jbWithBg((x, y) => { const d = Math.hypot(x, y);
                        if (d > 0.85 || d < 0.35) return null;
                        const icingLine = 0.05 + 0.1 * Math.sin(x * 9);
                        if (y < icingLine) { const si = jbNearIndex(x, y, JB_DONUT_SPRINKLES, 0.045);
                            if (si >= 0) return JB_DONUT_SPRINKLE_KEY[si]!; return d > 0.75 ? 'ICE2' : 'ICE1'; }
                        return d > 0.75 ? 'D2' : 'D1'; },
                        (x, y) => { const d = Math.hypot(x, y); if (d < 0.95) return 'PLATE'; return jbChecker(x, y, 8, 'BG1', 'BG2'); })) },
            ];

