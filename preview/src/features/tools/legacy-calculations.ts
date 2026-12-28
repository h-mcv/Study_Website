/** Typed projections of the original public calculators. Source: index.html
 * at e0f63eb, original units, elements, motion and readability algorithms.
 * The legacy app remains unchanged until cutover approval. */
export function numberValue(raw:string){
 const text=raw.trim();
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))throw Error('Enter a valid number.');
 const value=Number(text);
 if(!Number.isFinite(value)||Math.abs(value)>1e100)throw Error('Number outside the supported range.');
 return value;
}
export function optionalNumber(raw:string){return raw.trim()?numberValue(raw):null;}
export type MotionValues={u:number;v:number;a:number;t:number;s:number};
export type MotionInput={ [K in keyof MotionValues]:number|null };
function solveMotionLegacy(vals: MotionInput): {status:string;message?:string;count?:number;values?:MotionInput|MotionInput[]} { const order = ['u', 'v', 'a', 't', 's'] as const,
                    missing = order.filter(k => vals[k] === null), known = order.filter(k => vals[k] !== null);
                if (known.length < 3) return { status: 'need-more', count: known.length };
                if (known.length > 3) return { status: 'too-many' };
                const EPS = 1e-9, zero = (x:number) => Math.abs(x) < EPS, { u: rawU, v: rawV, a: rawA, t: rawT, s: rawS } = vals,
                    missKey = missing.join(','),
                    single = (extra:Partial<MotionValues>) => ({ status: 'ok', values: { ...vals, ...extra } }),
                    two = (e1:Partial<MotionValues>, e2:Partial<MotionValues>) => ({ status: 'ok-two', values: [{ ...vals, ...e1 }, { ...vals, ...e2 }] }),
                    err = (message:string) => ({ status: 'error', message }),
                    ambiguous = (message:string) => ({ status: 'ambiguous', message });
                const u=rawU!,v=rawV!,a=rawA!,t=rawT!,s=rawS!;
                if (missKey === 'a,t') { // known u, v, s
                    const denom = u + v;
                    if (zero(denom)) return zero(s) ?
                        ambiguous('u = −v makes this combination ambiguous — try adding a value for a or t instead.') :
                        err('u + v = 0 forces s = 0 — these values are inconsistent.');
                    const tt = 2 * s / denom;
                    if (zero(tt)) return ambiguous('This leaves acceleration undetermined — try adding a value for a or t instead.');
                    return single({ a: (v - u) / tt, t: tt });
                }
                if (missKey === 'a,s') { // known u, v, t
                    if (zero(t)) return zero(u - v) ?
                        ambiguous('t = 0 makes acceleration and displacement undetermined.') :
                        err('t = 0 requires u = v.');
                    return single({ a: (v - u) / t, s: (u + v) / 2 * t });
                }
                if (missKey === 't,s') { // known u, v, a
                    if (zero(a)) return zero(u - v) ?
                        ambiguous('With a = 0 and u = v, t and s could be anything — try adding a value for t or s instead.') :
                        err('With a = 0, v must equal u.');
                    const tt = (v - u) / a;
                    return single({ t: tt, s: (u + v) / 2 * tt });
                }
                if (missKey === 'v,s') return single({ v: u + a * t, s: u * t + 0.5 * a * t * t }); // known u, a, t
                if (missKey === 'v,t') { // known u, a, s
                    const disc = u * u + 2 * a * s;
                    if (disc < -EPS) return err('No real solution — check your numbers (v² would be negative).');
                    if (zero(a)) { if (zero(u)) return zero(s) ?
                            ambiguous('With u = a = 0, t could be anything — try adding a value for t instead. (v = 0.)') :
                            err('With u = 0 and a = 0, s must stay 0 — these values are inconsistent.');
                        return single({ v: u, t: s / u }); }
                    const root = Math.sqrt(Math.max(0, disc)), roots = zero(root) ? [0] : [root, -root],
                        opts = roots.map(vv => ({ v: vv, t: (vv - u) / a })).filter(o => o.t >= -EPS);
                    if (!opts.length) return err('No physically valid solution (would need negative time).');
                    return opts.length === 1 ? single(opts[0]!) : two(opts[0]!, opts[1]!);
                }
                if (missKey === 'v,a') { // known u, t, s
                    if (zero(t)) return zero(s) ?
                        ambiguous(`t = 0 leaves acceleration undetermined — v = u = ${String(u)}.`) :
                        err('t = 0 requires s = 0.');
                    const aa = 2 * (s - u * t) / (t * t);
                    return single({ a: aa, v: u + aa * t });
                }
                if (missKey === 'u,s') return single({ u: v - a * t, s: v * t - 0.5 * a * t * t }); // known v, a, t
                if (missKey === 'u,t') { // known v, a, s
                    const disc = v * v - 2 * a * s;
                    if (disc < -EPS) return err('No real solution — check your numbers (u² would be negative).');
                    if (zero(a)) { if (zero(v)) return zero(s) ?
                            ambiguous('With v = a = 0, t could be anything — try adding a value for t instead. (u = 0.)') :
                            err('With v = 0 and a = 0, s must stay 0 — these values are inconsistent.');
                        return single({ u: v, t: s / v }); }
                    const root = Math.sqrt(Math.max(0, disc)), roots = zero(root) ? [0] : [root, -root],
                        opts = roots.map(uu => ({ u: uu, t: (v - uu) / a })).filter(o => o.t >= -EPS);
                    if (!opts.length) return err('No physically valid solution (would need negative time).');
                    return opts.length === 1 ? single(opts[0]!) : two(opts[0]!, opts[1]!);
                }
                if (missKey === 'u,a') { // known v, t, s
                    if (zero(t)) return zero(s) ?
                        ambiguous(`t = 0 leaves acceleration undetermined — u = v = ${String(v)}.`) :
                        err('t = 0 requires s = 0.');
                    const uu = 2 * s / t - v;
                    return single({ u: uu, a: (v - uu) / t });
                }
                if (missKey === 'u,v') { // known a, t, s
                    if (zero(t)) return zero(s) ?
                        ambiguous('t = 0 leaves both u and v undetermined.') :
                        err('t = 0 requires s = 0.');
                    const uu = (s - 0.5 * a * t * t) / t;
                    return single({ u: uu, v: uu + a * t });
                }
                return err('Could not solve — check your numbers.'); }
export function solveMotion(values:MotionInput):MotionValues[]{
 const result=solveMotionLegacy(values);
 if(result.status!=='ok'&&result.status!=='ok-two')throw Error(result.message?result.message:'Enter exactly three known values.');
 const rows:MotionInput[]=Array.isArray(result.values)?result.values:result.values?[result.values]:[];
 const valid=rows.filter((row):row is MotionValues=>Object.values(row).every(v=>typeof v==='number'&&Number.isFinite(v))&&row.t!>=-1e-9);
 const close=(a:number,b:number)=>Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b));
 const checked=valid.filter(r=>close(r.v,r.u+r.a*r.t)&&close(r.s,r.u*r.t+.5*r.a*r.t*r.t));
 if(!checked.length)throw Error('No consistent finite solution with non-negative time.');
 return checked.map(r=>({...r,t:Math.max(0,r.t)}));
}
// Exact defined factors: rounded ones showed 36 km/h as 10.000008 m/s.
export const UNIT_CATEGORIES = {
                length: { label: 'Length', units: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 } },
                mass: { label: 'Mass', units: { mg: 0.000001, g: 0.001, kg: 1, tonne: 1000, oz: 0.028349523125, lb: 0.45359237, stone: 6.35029318 } },
                volume: { label: 'Volume', units: { mL: 0.001, L: 1, 'm³': 1000, ukPint: 0.56826125, ukGallon: 4.54609, ukFlOz: 0.0284130625 } },
                temperature: { label: 'Temperature', special: true },
                time: { label: 'Time', units: { s: 1, min: 60, hr: 3600, day: 86400, week: 604800 } },
                speed: { label: 'Speed', units: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 1852 / 3600 } },
            };
            export const UNITS_DEFAULT_PAIR = { length: ['m', 'ft'], mass: ['kg', 'lb'], volume: ['L', 'ukPint'], temperature: ['C', 'F'], time: ['min', 'hr'], speed: ['km/h', 'mph'] };
export type UnitCategory=keyof typeof UNIT_CATEGORIES;
export function unitOptions(category:UnitCategory){const def=UNIT_CATEGORIES[category];return 'units' in def?Object.keys(def.units):['C','F','K'];}
export function convertUnits(value:number,category:UnitCategory,from:string,to:string){
 if(!Number.isFinite(value)||!Object.hasOwn(UNIT_CATEGORIES,category)||!unitOptions(category).includes(from)||!unitOptions(category).includes(to))throw Error('Choose valid units and a finite number.');
 if(category==='temperature'){
  const c=from==='C'?value:from==='F'?(value-32)*5/9:value-273.15;
  if(c< -273.15-1e-9)throw Error('Temperature cannot be below absolute zero.');
  return to==='C'?c:to==='F'?c*9/5+32:c+273.15;
 }
 const factors=UNIT_CATEGORIES[category].units as Record<string,number>;
 const result=value*factors[from]!/factors[to]!;
 if(!Number.isFinite(result))throw Error('Result outside the supported range.');
 return result;
}
export const ELEMENTS = [
                { z: 1, sym: 'H', name: 'Hydrogen', mass: 1.01, cat: 'nonmetal' }, { z: 2, sym: 'He', name: 'Helium', mass: 4.00, cat: 'noble gas' },
                { z: 3, sym: 'Li', name: 'Lithium', mass: 6.94, cat: 'alkali metal' }, { z: 4, sym: 'Be', name: 'Beryllium', mass: 9.01, cat: 'alkaline earth metal' },
                { z: 5, sym: 'B', name: 'Boron', mass: 10.81, cat: 'metalloid' }, { z: 6, sym: 'C', name: 'Carbon', mass: 12.01, cat: 'nonmetal' },
                { z: 7, sym: 'N', name: 'Nitrogen', mass: 14.01, cat: 'nonmetal' }, { z: 8, sym: 'O', name: 'Oxygen', mass: 16.00, cat: 'nonmetal' },
                { z: 9, sym: 'F', name: 'Fluorine', mass: 19.00, cat: 'halogen' }, { z: 10, sym: 'Ne', name: 'Neon', mass: 20.18, cat: 'noble gas' },
                { z: 11, sym: 'Na', name: 'Sodium', mass: 22.99, cat: 'alkali metal' }, { z: 12, sym: 'Mg', name: 'Magnesium', mass: 24.31, cat: 'alkaline earth metal' },
                { z: 13, sym: 'Al', name: 'Aluminium', mass: 26.98, cat: 'post-transition metal' }, { z: 14, sym: 'Si', name: 'Silicon', mass: 28.09, cat: 'metalloid' },
                { z: 15, sym: 'P', name: 'Phosphorus', mass: 30.97, cat: 'nonmetal' }, { z: 16, sym: 'S', name: 'Sulfur', mass: 32.07, cat: 'nonmetal' },
                { z: 17, sym: 'Cl', name: 'Chlorine', mass: 35.45, cat: 'halogen' }, { z: 18, sym: 'Ar', name: 'Argon', mass: 39.95, cat: 'noble gas' },
                { z: 19, sym: 'K', name: 'Potassium', mass: 39.10, cat: 'alkali metal' }, { z: 20, sym: 'Ca', name: 'Calcium', mass: 40.08, cat: 'alkaline earth metal' },
                { z: 21, sym: 'Sc', name: 'Scandium', mass: 44.96, cat: 'transition metal' }, { z: 22, sym: 'Ti', name: 'Titanium', mass: 47.87, cat: 'transition metal' },
                { z: 23, sym: 'V', name: 'Vanadium', mass: 50.94, cat: 'transition metal' }, { z: 24, sym: 'Cr', name: 'Chromium', mass: 52.00, cat: 'transition metal' },
                { z: 25, sym: 'Mn', name: 'Manganese', mass: 54.94, cat: 'transition metal' }, { z: 26, sym: 'Fe', name: 'Iron', mass: 55.85, cat: 'transition metal' },
                { z: 27, sym: 'Co', name: 'Cobalt', mass: 58.93, cat: 'transition metal' }, { z: 28, sym: 'Ni', name: 'Nickel', mass: 58.69, cat: 'transition metal' },
                { z: 29, sym: 'Cu', name: 'Copper', mass: 63.55, cat: 'transition metal' }, { z: 30, sym: 'Zn', name: 'Zinc', mass: 65.38, cat: 'transition metal' },
                { z: 31, sym: 'Ga', name: 'Gallium', mass: 69.72, cat: 'post-transition metal' }, { z: 32, sym: 'Ge', name: 'Germanium', mass: 72.63, cat: 'metalloid' },
                { z: 33, sym: 'As', name: 'Arsenic', mass: 74.92, cat: 'metalloid' }, { z: 34, sym: 'Se', name: 'Selenium', mass: 78.97, cat: 'nonmetal' },
                { z: 35, sym: 'Br', name: 'Bromine', mass: 79.90, cat: 'halogen' }, { z: 36, sym: 'Kr', name: 'Krypton', mass: 83.80, cat: 'noble gas' },
                { z: 37, sym: 'Rb', name: 'Rubidium', mass: 85.47, cat: 'alkali metal' }, { z: 38, sym: 'Sr', name: 'Strontium', mass: 87.62, cat: 'alkaline earth metal' },
                { z: 39, sym: 'Y', name: 'Yttrium', mass: 88.91, cat: 'transition metal' }, { z: 40, sym: 'Zr', name: 'Zirconium', mass: 91.22, cat: 'transition metal' },
                { z: 41, sym: 'Nb', name: 'Niobium', mass: 92.91, cat: 'transition metal' }, { z: 42, sym: 'Mo', name: 'Molybdenum', mass: 95.95, cat: 'transition metal' },
                { z: 43, sym: 'Tc', name: 'Technetium', mass: 98, cat: 'transition metal' }, { z: 44, sym: 'Ru', name: 'Ruthenium', mass: 101.07, cat: 'transition metal' },
                { z: 45, sym: 'Rh', name: 'Rhodium', mass: 102.91, cat: 'transition metal' }, { z: 46, sym: 'Pd', name: 'Palladium', mass: 106.42, cat: 'transition metal' },
                { z: 47, sym: 'Ag', name: 'Silver', mass: 107.87, cat: 'transition metal' }, { z: 48, sym: 'Cd', name: 'Cadmium', mass: 112.41, cat: 'transition metal' },
                { z: 49, sym: 'In', name: 'Indium', mass: 114.82, cat: 'post-transition metal' }, { z: 50, sym: 'Sn', name: 'Tin', mass: 118.71, cat: 'post-transition metal' },
                { z: 51, sym: 'Sb', name: 'Antimony', mass: 121.76, cat: 'metalloid' }, { z: 52, sym: 'Te', name: 'Tellurium', mass: 127.60, cat: 'metalloid' },
                { z: 53, sym: 'I', name: 'Iodine', mass: 126.90, cat: 'halogen' }, { z: 54, sym: 'Xe', name: 'Xenon', mass: 131.29, cat: 'noble gas' },
                { z: 55, sym: 'Cs', name: 'Caesium', mass: 132.91, cat: 'alkali metal' }, { z: 56, sym: 'Ba', name: 'Barium', mass: 137.33, cat: 'alkaline earth metal' },
                { z: 57, sym: 'La', name: 'Lanthanum', mass: 138.91, cat: 'lanthanide' }, { z: 58, sym: 'Ce', name: 'Cerium', mass: 140.12, cat: 'lanthanide' },
                { z: 59, sym: 'Pr', name: 'Praseodymium', mass: 140.91, cat: 'lanthanide' }, { z: 60, sym: 'Nd', name: 'Neodymium', mass: 144.24, cat: 'lanthanide' },
                { z: 61, sym: 'Pm', name: 'Promethium', mass: 145, cat: 'lanthanide' }, { z: 62, sym: 'Sm', name: 'Samarium', mass: 150.36, cat: 'lanthanide' },
                { z: 63, sym: 'Eu', name: 'Europium', mass: 151.96, cat: 'lanthanide' }, { z: 64, sym: 'Gd', name: 'Gadolinium', mass: 157.25, cat: 'lanthanide' },
                { z: 65, sym: 'Tb', name: 'Terbium', mass: 158.93, cat: 'lanthanide' }, { z: 66, sym: 'Dy', name: 'Dysprosium', mass: 162.50, cat: 'lanthanide' },
                { z: 67, sym: 'Ho', name: 'Holmium', mass: 164.93, cat: 'lanthanide' }, { z: 68, sym: 'Er', name: 'Erbium', mass: 167.26, cat: 'lanthanide' },
                { z: 69, sym: 'Tm', name: 'Thulium', mass: 168.93, cat: 'lanthanide' }, { z: 70, sym: 'Yb', name: 'Ytterbium', mass: 173.05, cat: 'lanthanide' },
                { z: 71, sym: 'Lu', name: 'Lutetium', mass: 174.97, cat: 'lanthanide' }, { z: 72, sym: 'Hf', name: 'Hafnium', mass: 178.49, cat: 'transition metal' },
                { z: 73, sym: 'Ta', name: 'Tantalum', mass: 180.95, cat: 'transition metal' }, { z: 74, sym: 'W', name: 'Tungsten', mass: 183.84, cat: 'transition metal' },
                { z: 75, sym: 'Re', name: 'Rhenium', mass: 186.21, cat: 'transition metal' }, { z: 76, sym: 'Os', name: 'Osmium', mass: 190.23, cat: 'transition metal' },
                { z: 77, sym: 'Ir', name: 'Iridium', mass: 192.22, cat: 'transition metal' }, { z: 78, sym: 'Pt', name: 'Platinum', mass: 195.08, cat: 'transition metal' },
                { z: 79, sym: 'Au', name: 'Gold', mass: 196.97, cat: 'transition metal' }, { z: 80, sym: 'Hg', name: 'Mercury', mass: 200.59, cat: 'transition metal' },
                { z: 81, sym: 'Tl', name: 'Thallium', mass: 204.38, cat: 'post-transition metal' }, { z: 82, sym: 'Pb', name: 'Lead', mass: 207.2, cat: 'post-transition metal' },
                { z: 83, sym: 'Bi', name: 'Bismuth', mass: 208.98, cat: 'post-transition metal' }, { z: 84, sym: 'Po', name: 'Polonium', mass: 209, cat: 'metalloid' },
                { z: 85, sym: 'At', name: 'Astatine', mass: 210, cat: 'halogen' }, { z: 86, sym: 'Rn', name: 'Radon', mass: 222, cat: 'noble gas' },
                { z: 87, sym: 'Fr', name: 'Francium', mass: 223, cat: 'alkali metal' }, { z: 88, sym: 'Ra', name: 'Radium', mass: 226, cat: 'alkaline earth metal' },
                { z: 89, sym: 'Ac', name: 'Actinium', mass: 227, cat: 'actinide' }, { z: 90, sym: 'Th', name: 'Thorium', mass: 232.04, cat: 'actinide' },
                { z: 91, sym: 'Pa', name: 'Protactinium', mass: 231.04, cat: 'actinide' }, { z: 92, sym: 'U', name: 'Uranium', mass: 238.03, cat: 'actinide' },
                { z: 93, sym: 'Np', name: 'Neptunium', mass: 237, cat: 'actinide' }, { z: 94, sym: 'Pu', name: 'Plutonium', mass: 244, cat: 'actinide' },
                { z: 95, sym: 'Am', name: 'Americium', mass: 243, cat: 'actinide' }, { z: 96, sym: 'Cm', name: 'Curium', mass: 247, cat: 'actinide' },
                { z: 97, sym: 'Bk', name: 'Berkelium', mass: 247, cat: 'actinide' }, { z: 98, sym: 'Cf', name: 'Californium', mass: 251, cat: 'actinide' },
                { z: 99, sym: 'Es', name: 'Einsteinium', mass: 252, cat: 'actinide' }, { z: 100, sym: 'Fm', name: 'Fermium', mass: 257, cat: 'actinide' },
                { z: 101, sym: 'Md', name: 'Mendelevium', mass: 258, cat: 'actinide' }, { z: 102, sym: 'No', name: 'Nobelium', mass: 259, cat: 'actinide' },
                { z: 103, sym: 'Lr', name: 'Lawrencium', mass: 266, cat: 'actinide' }, { z: 104, sym: 'Rf', name: 'Rutherfordium', mass: 267, cat: 'transition metal' },
                { z: 105, sym: 'Db', name: 'Dubnium', mass: 268, cat: 'transition metal' }, { z: 106, sym: 'Sg', name: 'Seaborgium', mass: 269, cat: 'transition metal' },
                { z: 107, sym: 'Bh', name: 'Bohrium', mass: 270, cat: 'transition metal' }, { z: 108, sym: 'Hs', name: 'Hassium', mass: 269, cat: 'transition metal' },
                { z: 109, sym: 'Mt', name: 'Meitnerium', mass: 278, cat: 'unknown' }, { z: 110, sym: 'Ds', name: 'Darmstadtium', mass: 281, cat: 'unknown' },
                { z: 111, sym: 'Rg', name: 'Roentgenium', mass: 282, cat: 'unknown' }, { z: 112, sym: 'Cn', name: 'Copernicium', mass: 285, cat: 'unknown' },
                { z: 113, sym: 'Nh', name: 'Nihonium', mass: 286, cat: 'post-transition metal' }, { z: 114, sym: 'Fl', name: 'Flerovium', mass: 289, cat: 'post-transition metal' },
                { z: 115, sym: 'Mc', name: 'Moscovium', mass: 290, cat: 'post-transition metal' }, { z: 116, sym: 'Lv', name: 'Livermorium', mass: 293, cat: 'post-transition metal' },
                { z: 117, sym: 'Ts', name: 'Tennessine', mass: 294, cat: 'halogen' }, { z: 118, sym: 'Og', name: 'Oganesson', mass: 294, cat: 'noble gas' },
            ];
            export const PERIODIC_CATEGORIES = [
                { id: 'alkali metal', label: 'Alkali metal', color: '#f6b73c' }, { id: 'alkaline earth metal', label: 'Alkaline earth metal', color: '#f2d43c' },
                { id: 'transition metal', label: 'Transition metal', color: '#f4c9a6' }, { id: 'lanthanide', label: 'Lanthanide', color: '#c6a6f4' },
                { id: 'actinide', label: 'Actinide', color: '#f4a6d8' }, { id: 'metalloid', label: 'Metalloid', color: '#a6d8c6' },
                { id: 'post-transition metal', label: 'Post-transition metal', color: '#a6c6f4' }, { id: 'nonmetal', label: 'Nonmetal', color: '#9fe3a0' },
                { id: 'halogen', label: 'Halogen', color: '#9fd7e3' }, { id: 'noble gas', label: 'Noble gas', color: '#d0a6f4' },
                { id: 'unknown', label: 'Not yet classified', color: '#d7d7d7' },
            ];
            // Maps an atomic number to its real {row, col} position in the standard 18-column periodic
            // table shape (rows 1-7 are the periods; rows 8-9 are the pulled-out lanthanide/actinide
            // series, rendered in their own grid below so the main 7-row grid stays a true rectangle).
            export function periodicPos(z:number) {
                if (z >= 57 && z <= 71) return { row: 8, col: 4 + (z - 57) };
                if (z >= 89 && z <= 103) return { row: 9, col: 4 + (z - 89) };
                if (z === 1) return { row: 1, col: 1 };
                if (z === 2) return { row: 1, col: 18 };
                if (z === 3) return { row: 2, col: 1 };
                if (z === 4) return { row: 2, col: 2 };
                if (z >= 5 && z <= 10) return { row: 2, col: 13 + (z - 5) };
                if (z === 11) return { row: 3, col: 1 };
                if (z === 12) return { row: 3, col: 2 };
                if (z >= 13 && z <= 18) return { row: 3, col: 13 + (z - 13) };
                if (z === 19) return { row: 4, col: 1 };
                if (z === 20) return { row: 4, col: 2 };
                if (z >= 21 && z <= 30) return { row: 4, col: 3 + (z - 21) };
                if (z >= 31 && z <= 36) return { row: 4, col: 13 + (z - 31) };
                if (z === 37) return { row: 5, col: 1 };
                if (z === 38) return { row: 5, col: 2 };
                if (z >= 39 && z <= 48) return { row: 5, col: 3 + (z - 39) };
                if (z >= 49 && z <= 54) return { row: 5, col: 13 + (z - 49) };
                if (z === 55) return { row: 6, col: 1 };
                if (z === 56) return { row: 6, col: 2 };
                if (z >= 72 && z <= 80) return { row: 6, col: 4 + (z - 72) };
                if (z >= 81 && z <= 86) return { row: 6, col: 13 + (z - 81) };
                if (z === 87) return { row: 7, col: 1 };
                if (z === 88) return { row: 7, col: 2 };
                if (z >= 104 && z <= 112) return { row: 7, col: 4 + (z - 104) };
                if (z >= 113 && z <= 118) return { row: 7, col: 13 + (z - 113) };
                return { row: 1, col: 1 };
            }
function countSyllablesInWord(word:string) { word = word.toLowerCase().replace(/[^a-z]/g, ''); if (!word) return 0;
                if (word.length <= 3) return 1;
                word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
                const matches = word.match(/[aeiouy]{1,2}/g); return matches ? matches.length : 1; }
            function analyzeText(text:string) { const trimmed = text.trim(); if (!trimmed) return null;
                const words = trimmed.split(/\s+/).filter(Boolean), wordCount = words.length,
                    charCount = text.length,
                    sentenceCount = Math.max(trimmed.split(/[.!?]+(?:\s|$)/).map(s => s.trim()).filter(Boolean).length, 1),
                    paragraphCount = Math.max(trimmed.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).length, 1),
                    syllables = words.reduce((sum, w) => sum + countSyllablesInWord(w), 0),
                    avgWordsPerSentence = wordCount / sentenceCount, avgSyllablesPerWord = syllables / wordCount,
                    fleschScore = 206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord,
                    fkGrade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
                return { wordCount, charCount, sentenceCount, paragraphCount, avgWordsPerSentence, fleschScore, fkGrade,
                    readingTimeMin: wordCount / 200, speakingTimeMin: wordCount / 130 }; }
            export function fleschLabel(score:number) { if (score >= 90) return 'Very easy'; if (score >= 70) return 'Easy';
                if (score >= 60) return 'Fairly easy'; if (score >= 50) return 'Standard'; if (score >= 30) return 'Fairly difficult';
                if (score >= 0) return 'Difficult'; return 'Very difficult'; }
export function readability(text:string){if(text.length>100000)throw Error('Use up to 100,000 characters.');return analyzeText(text);}
export function statistics(raw:string){
 return statisticsFromText(raw,false);
}
export function legacyStatistics(raw:string){
 return statisticsFromText(raw,true);
}
function statisticsFromText(raw:string,skipInvalid:boolean){
 if(raw.length>100000)throw Error('Use up to 100,000 characters.');
 const tokens=raw.trim().split(/[\s,;]+/).filter(Boolean);
 const values=skipInvalid?tokens.map(Number).filter(Number.isFinite):tokens.map(numberValue);
 if(!values.length||values.length>10000)throw Error('Enter 1–10,000 numerical values.');
 const sorted=[...values].sort((a,b)=>a-b),n=values.length,sum=values.reduce((a,b)=>a+b,0),mean=sum/n;
 const median=(s:number[])=>s.length?s.length%2?s[(s.length-1)/2]!:(s[s.length/2-1]!+s[s.length/2]!)/2:null;
 const q1=median(sorted.slice(0,Math.floor(n/2))),q3=median(sorted.slice(Math.ceil(n/2))),mid=median(sorted)!;
 const min=sorted[0]!,max=sorted[n-1]!,variance=values.reduce((sum,v)=>sum+(v-mean)**2,0)/n;
 const freq=new Map<number,number>();for(const v of values)freq.set(v,(freq.get(v)??0)+1);
 const maxFreq=Math.max(...freq.values()),mode=maxFreq===1?[]:[...freq].filter(([,count])=>count===maxFreq).map(([v])=>v).sort((a,b)=>a-b);
 const iqr=q1===null||q3===null?null:q3-q1;
 const outliers=iqr===null||q1===null||q3===null?[]:[...new Set(sorted.filter(v=>v<q1-1.5*iqr||v>q3+1.5*iqr))];
 return {n,sum,mean,min,max,range:max-min,median:mid,mode,variance,stdDev:Math.sqrt(variance),q1,q3,iqr,outliers};
}
export function significantFigures(raw:string,sig:number){
 const n=numberValue(raw);
 if(!Number.isInteger(sig)||sig<1||sig>15)throw Error('Choose 1–15 significant figures.');
 const [mantissa,exponent]=n.toExponential(sig-1).split('e');
 // 100 to 1 s.f. is "100", not "1e+2": write the number out in full, as the original tool did.
 const power=Number(exponent),rounded=power<21&&power>-21?Number(n.toPrecision(sig)).toFixed(Math.max(0,sig-1-power)):n.toPrecision(sig);
 return {rounded,mantissa:mantissa!,exponent:power};
}
export type TriangleInput={opp:number|null;adj:number|null;hyp:number|null;angle:number|null};
export function solveTriangle(values:TriangleInput){
 let {opp,adj,hyp,angle}=values;
 if(Object.values(values).filter(v=>v!==null).length!==2)throw Error('Enter exactly two known values.');
 if([opp,adj,hyp].some(v=>v!==null&&(!Number.isFinite(v)||v<=0))||angle!==null&&(!Number.isFinite(angle)||angle<=0||angle>=90))throw Error('Use positive sides and an acute angle.');
 const rad=(a:number)=>a*Math.PI/180,deg=(a:number)=>a*180/Math.PI;
 if(opp!==null&&adj!==null){hyp=Math.hypot(opp,adj);angle=deg(Math.atan2(opp,adj));}
 else if(opp!==null&&hyp!==null){if(opp>=hyp)throw Error('Hypotenuse must be longer than either side.');adj=Math.sqrt((hyp-opp)*(hyp+opp));angle=deg(Math.atan2(opp,adj));}
 else if(adj!==null&&hyp!==null){if(adj>=hyp)throw Error('Hypotenuse must be longer than either side.');opp=Math.sqrt((hyp-adj)*(hyp+adj));angle=deg(Math.atan2(opp,adj));}
 else if(angle!==null&&opp!==null){hyp=opp/Math.sin(rad(angle));adj=opp/Math.tan(rad(angle));}
 else if(angle!==null&&adj!==null){hyp=adj/Math.cos(rad(angle));opp=adj*Math.tan(rad(angle));}
 else if(angle!==null&&hyp!==null){opp=hyp*Math.sin(rad(angle));adj=hyp*Math.cos(rad(angle));}
 if(opp===null||adj===null||hyp===null||angle===null||![opp,adj,hyp,angle].every(Number.isFinite))throw Error('No finite triangle.');
 return {opp,adj,hyp,angle,otherAngle:90-angle};
}
export function acidity(field:string,value:number){
 if(!Number.isFinite(value)||!['ph','poh','h','oh'].includes(field))throw Error('Choose a finite value.');
 if((field==='ph'||field==='poh')&&(value<0||value>14)|| (field==='h'||field==='oh')&&value<=0)throw Error('Use pH/pOH 0–14 or a positive concentration.');
 const ph=field==='ph'?value:field==='poh'?14-value:field==='h'?-Math.log10(value):14+Math.log10(value);
 const poh=14-ph,h=10**(-ph),oh=10**(-poh);
 if(!Number.isFinite(h)||!Number.isFinite(oh)||h<=0||oh<=0)throw Error('Concentration outside the supported range.');
 return {ph,poh,h,oh};
}
export function molarity(c:number|null,v:number|null,n:number|null){
 if([c,v,n].filter(x=>x!==null).length!==2)throw Error('Enter exactly two known values.');
 const C=c??n!/v!,V=v??n!/c!,N=n??c!*v!;
 if(![C,V,N].every(Number.isFinite)||C<0||V<=0||N<0)throw Error('Use non-negative moles and concentration, with positive volume.');
 return {c:C,v:V,n:N};
}
type Fraction={n:bigint;d:bigint};
const abs=(n:bigint)=>n<0n?-n:n;
function gcd(a:bigint,b:bigint):bigint{while(b){[a,b]=[b,a%b];}return abs(a);}
function f(n:bigint,d=1n):Fraction{if(!d)throw Error('Division by zero.');const g=gcd(n,d);return {n:n/g*(d<0n?-1n:1n),d:abs(d/g)};}
const mul=(a:Fraction,b:Fraction)=>f(a.n*b.n,a.d*b.d),sub=(a:Fraction,b:Fraction)=>f(a.n*b.d-b.n*a.d,a.d*b.d),add=(a:Fraction,b:Fraction)=>f(a.n*b.d+b.n*a.d,a.d*b.d),div=(a:Fraction,b:Fraction)=>f(a.n*b.d,a.d*b.n),neg=(a:Fraction)=>f(-a.n,a.d);
const label=(a:Fraction)=>a.d===1n?String(a.n):a.n+'/'+a.d;
const approximate=(a:Fraction)=>Number(a.n)/Number(a.d);
function decimal(raw:string){const s=raw.trim();if(s.length>24||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))throw Error('Use a decimal or fraction with at most 24 characters per part.');const [whole='',part='']=s.replace(/^[+-]/,'').split('.');return f(BigInt((whole||'0')+part)*(s.startsWith('-')?-1n:1n),10n**BigInt(part.length));}
export function coefficient(raw:string){const parts=raw.split('/');if(parts.length>2)throw Error('Use a single fraction bar.');return parts.length===2?div(decimal(parts[0]!),decimal(parts[1]!)):decimal(parts[0]!);}
function sqrtInt(n:bigint){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));while(true){const next=(x+n/x)/2n;if(next>=x)return x;x=next;}}
/** √|d| ÷ |den| as a simplified surd, e.g. √40 ÷ 4 is √10/2. Square factors are
 * only searched up to a bound, which covers every exam-sized coefficient. */
function surd(d:Fraction,den:Fraction){
 let radicand=abs(d.n)*d.d,outside=1n;
 for(let k=2n;k<=10000n&&k*k<=radicand;k++)while(radicand%(k*k)===0n){radicand/=k*k;outside*=k;}
 const size=div(f(outside,d.d),f(abs(den.n),den.d));
 return (size.n===1n?'':String(size.n))+'√'+radicand+(size.d===1n?'':'/'+size.d);
}
export function quadratic(aRaw:string,bRaw:string,cRaw:string){
 const a=coefficient(aRaw),b=coefficient(bRaw),c=coefficient(cRaw);
 const coefficients=[a,b,c].map(approximate);
 if(!a.n){return {kind:!b.n?(!c.n?'all':'none'):'linear',exact:b.n?[label(div(neg(c),b))]:[],approximate:b.n?[String(approximate(div(neg(c),b)))]:[],coefficients,discriminant:null};}
 const d=sub(mul(b,b),mul(f(4n),mul(a,c))),den=mul(f(2n),a),r=div(neg(b),den);
 const rootN=sqrtInt(abs(d.n)),rootD=sqrtInt(d.d);
 const square=rootN*rootN===abs(d.n)&&rootD*rootD===d.d;
 const root=square?div(f(rootN,rootD),den):null;
 const real=approximate(r),delta=Math.sqrt(Math.abs(approximate(d)))/approximate(den);
 let exact:string[],numeric:string[];
 if(d.n<0n){
  const imag=root?(abs(root.n)===1n&&root.d===1n?'':label(f(abs(root.n),root.d))+' '):surd(d,den)+' ';
  exact=r.n?[label(r)+' ± '+imag+'i']:[imag+'i','-'+imag+'i'];numeric=[real+' ± '+Math.abs(delta)+' i'];
 }else if(root){
  exact=[label(add(r,root)),label(sub(r,root))];numeric=[String(real+delta),String(real-delta)];
 }else{
  const term=surd(d,den);
  exact=r.n?[label(r)+' + '+term,label(r)+' − '+term]:[term,'−'+term];numeric=[String(real+delta),String(real-delta)];
 }
 return {kind:d.n<0n?'complex':d.n===0n?'repeated':'quadratic',exact:[...new Set(exact)],approximate:[...new Set(numeric)],coefficients,discriminant:label(d)};
}
export function simultaneous(raw:readonly string[]){
 if(raw.length!==6)throw Error('Enter six coefficients.');
 const [a,b,c,d,e,g]=raw.map(coefficient) as [Fraction,Fraction,Fraction,Fraction,Fraction,Fraction];
 if((!a.n&&!b.n&&c.n)||(!d.n&&!e.n&&g.n))return {kind:'none',exact:[]};
 const determinant=sub(mul(a,e),mul(d,b));
 if(!determinant.n)return {kind:sub(mul(a,g),mul(d,c)).n||sub(mul(b,g),mul(e,c)).n?'none':'infinite',exact:[]};
 const x=div(sub(mul(c,e),mul(g,b)),determinant),y=div(sub(mul(a,g),mul(d,c)),determinant);
 return {kind:'unique',exact:[label(x),label(y)],approximate:[approximate(x),approximate(y)]};
}
