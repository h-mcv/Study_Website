type RealFunction=(x:number)=>number;
const functions:Record<string,RealFunction> = {sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,ln:Math.log,log:Math.log10,exp:Math.exp,abs:Math.abs};
export function expression(source:string):RealFunction {
    const input = source.trim().toLowerCase().replaceAll('−','-').replaceAll('π','pi').replace(/\s+/g,'');
    if (input.length > 200) throw new Error('Use an expression under 200 characters.');
    const tokens = input.match(/(?:\d+(?:\.\d*)?|\.\d+)|[a-z]+|[()+*/^-]/g) || [];
    if (!input || tokens.join('') !== input) throw new Error('Use numbers, x, parentheses and ordinary maths operators.');
    const parts:string[] = [];
    for (const token of tokens) {
        const previous = parts.at(-1);
        if (previous && (/^\d|^\.|^(x|pi|e|\))$/.test(previous)) && (/^\d|^\.|^[a-z(]/.test(token))) parts.push('*');
        parts.push(token);
    }
    let i = 0;
    function parse(min = 0):RealFunction {
        const token = parts[i++]??'';
        let left:RealFunction;
        if (token === '+' || token === '-') {
            const arg = parse(3);
            left = token === '-' ? x => -arg(x) : arg;
        } else if (token === '(' || Object.hasOwn(functions,token)) {
            const fn = token === '(' ? null : functions[token];
            if (fn && parts[i++] !== '(') throw new Error('Use parentheses after function names.');
            const arg = parse();
            if (parts[i++] !== ')') throw new Error('Check the parentheses.');
            left = fn ? x => fn(arg(x)) : arg;
        } else if (token === 'x') left = x => x;
        else if (token === 'pi') left = () => Math.PI;
        else if (token === 'e') left = () => Math.E;
        else if (token && /^\d|^\./.test(token)) left = () => Number(token);
        else throw new Error('Check for a missing number, variable or operator.');
        const precedence:Record<string,number> = {'+':1,'-':1,'*':2,'/':2,'^':4};
        while ((precedence[parts[i]??''] || 0) > min) {
            const operator = parts[i++]!;
            const right = parse(precedence[operator]! - (operator === '^' ? 1 : 0));
            const lhs = left;
            left = operator === '+' ? x => lhs(x)+right(x) : operator === '-' ? x => lhs(x)-right(x) :
                operator === '*' ? x => lhs(x)*right(x) : operator === '/' ? x => lhs(x)/right(x) : x => lhs(x)**right(x);
        }
        return left;
    }
    const result = parse();
    if (i !== parts.length) throw new Error('There is an unexpected term at the end.');
    return result;
}

export function polynomial(source:string, mode:'differentiate'|'integrate') {
    const text = source.toLowerCase().replace(/[\s*]/g,'').replaceAll('−','-');
    const terms = text.match(/[+-]?[^+-]+/g) || [];
    if (!terms.length || terms.join('') !== text || terms.length > 40 || text.length > 350) throw new Error('Enter a polynomial such as 3x^2 - 2x + 5.');
    const result = new Map<number,number>();
    const steps:string[] = [];
    for (const term of terms) {
        const match = term.match(/^([+-]?)(\d+(?:\.\d+)?|\.\d+)?(x)?(?:\^(\d{1,2}))?$/);
        if (!match || (!match[2] && !match[3]) || (match[4] && !match[3])) throw new Error('Use polynomial terms with non-negative whole-number exponents.');
        const c = (match[1] === '-' ? -1 : 1)*Number(match[2] || 1);
        const power = match[3] ? Number(match[4] || 1) : 0;
        const nextPower = mode === 'differentiate' ? power-1 : power+1;
        const nextC = mode === 'differentiate' ? c*power : c/(power+1);
        steps.push(nextC === 0 ? term + ' → 0' :
            mode === 'differentiate' ? term + ' → ' + format(c) + ' × ' + power + ' × x^' + nextPower :
            term + ' → (' + format(c) + ' ÷ ' + (power+1) + ') × x^' + nextPower);
        if (nextC !== 0) result.set(nextPower,(result.get(nextPower)||0)+nextC);
    }
    const combined = [...result.entries()].sort((a,b) => b[0]-a[0]).filter(([,c]) => Math.abs(c) > 1e-14)
        .map(([n,c],i) => (c < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '') +
            (Math.abs(c) === 1 && n ? '' : format(Math.abs(c))) + (n ? 'x' + (n === 1 ? '' : '^'+n) : ''));
    return {answer:(combined.join('') || '0') + (mode === 'integrate' ? ' + C' : ''),steps, terms:result};
}

export const format = (number:number) => Number.isFinite(number) ? Number(number.toPrecision(8)).toString() : 'undefined';

export function parseMatrix(input:string):number[][] {
    const rows = input.trim().split(/[;\n]+/).map(row => row.trim().split(/[\s,]+/).map(value => value === '' ? NaN : Number(value)));
    if (!rows.length || rows.length > 5 || rows[0]!.length > 5 ||
        rows.some(row => row.length !== rows[0]!.length || row.some(value => !Number.isFinite(value)))) {
        throw new Error('Enter a rectangular matrix up to 5 × 5. Separate rows with a newline.');
    }
    return rows;
}

export function matrixOperation(a:number[][],b:number[][]|null,operation:'add'|'subtract'|'multiply'|'transpose'|'determinant'|'inverse'):number[][] {
    if(!a.length||!a[0]?.length)throw Error('Use a nonempty matrix.');
    const square = a.length === a[0].length;
    if (operation === 'transpose') return a[0].map((_,i) => a.map(row => row[i]!));
    if (operation === 'determinant' || operation === 'inverse') {
        if (!square) throw new Error('Use a square matrix.');
        const n = a.length;
        const rows = a.map((row,i) => [...row,...Array.from({length:n},(_,j) => Number(i === j))]);
        let determinant = 1;
        for (let col=0; col<n; col++) {
            let pivot = col;
            for (let row=col+1; row<n; row++) if (Math.abs(rows[row]![col]!) > Math.abs(rows[pivot]![col]!)) pivot = row;
            if (rows[pivot]![col]! === 0) {
                if (operation === 'determinant') return [[0]];
                throw new Error('This matrix is singular.');
            }
            if (pivot !== col) { [rows[pivot],rows[col]] = [rows[col]!,rows[pivot]!]; determinant *= -1; }
            const divisor = rows[col]![col]!;
            determinant *= divisor;
            rows[col] = rows[col]!.map(value => value/divisor);
            for (let row=0; row<n; row++) {
                if (row === col) continue;
                const multiplier = rows[row]![col]!;
                rows[row] = rows[row]!.map((value,index) => value - multiplier*rows[col]![index]!);
            }
        }
        return operation === 'determinant' ? [[determinant]] : rows.map(row => row.slice(n));
    }
    if(!b||!b.length||!b[0]?.length)throw Error('Enter matrix B.');
    if (operation === 'multiply') {
        if (a[0]!.length !== b.length) throw new Error('Columns in A must equal rows in B.');
        return a.map(row => b[0]!.map((_,i) => row.reduce((sum,value,j) => sum + value*b[j]![i]!,0)));
    }
    if (a.length !== b.length || a[0]!.length !== b[0]!.length) throw new Error('A and B must have the same size.');
    return a.map((row,i) => row.map((value,j) => value + b[i]![j]! *(operation === 'subtract' ? -1 : 1)));
}

function logFactorial(n:number) {
    let result = 0;
    for (let i=2;i<=n;i++) result += Math.log(i);
    return result;
}

export function distribution(type:'binomial'|'poisson',n:number,p:number,k:number) {
    if (!Number.isInteger(k) || k < 0 || k > 1000) throw new Error('Use a whole-number outcome between 0 and 1000.');
    if (type === 'poisson') {
        if (p < 0 || p > 1000) throw new Error('Use a mean between 0 and 1000.');
        const pmf = (x:number) => p === 0 ? Number(x === 0) : Math.exp(x*Math.log(p)-p-logFactorial(x));
        return {exact:pmf(k),cumulative:Math.min(1,Array.from({length:k+1},(_,x) => pmf(x)).reduce((a,b) => a+b,0)),mean:p,variance:p};
    }
    if (!Number.isInteger(n) || n < k || n > 1000 || p < 0 || p > 1) throw new Error('Use 0 ≤ k ≤ n ≤ 1000 and a probability between 0 and 1.');
    const pmf = (x:number) => p === 0 ? Number(x === 0) : p === 1 ? Number(x === n) :
        Math.exp(logFactorial(n)-logFactorial(x)-logFactorial(n-x)+x*Math.log(p)+(n-x)*Math.log1p(-p));
    return {exact:pmf(k),cumulative:Math.min(1,Array.from({length:k+1},(_,x) => pmf(x)).reduce((a,b) => a+b,0)),mean:n*p,variance:n*p*(1-p)};
}

const elementSymbols = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));
function molecule(formula:string) {
    const entries = formula.match(/[A-Z][a-z]?|[()\[\]]|\d+/g) || [];
    if (!entries.length || entries.join('') !== formula) throw new Error('Use element symbols and neutral molecular formulas, such as Ca(OH)2.');
    const groups:{open:string;counts:Map<string,bigint>}[] = [{open:'',counts:new Map()}];
    for (let i=0;i<entries.length;i++) {
        const token = entries[i]!;
        if (token === '(' || token === '[') { groups.push({open:token,counts:new Map()}); continue; }
        let source:Map<string,bigint>;
        if (token === ')' || token === ']') {
            if (groups.length === 1 || groups.at(-1)!.open !== (token === ')' ? '(' : '[')) throw new Error('Check matching brackets in ' + formula + '.');
            source = groups.pop()!.counts;
            if (!source.size) throw new Error('Avoid empty groups in a formula.');
        } else {
            if (!elementSymbols.has(token)) throw new Error('Unrecognised element or misplaced subscript in ' + formula + '.');
            source = new Map([[token,1n]]);
        }
        const multiplier = /^\d/.test(entries[i+1] || '') ? BigInt(entries[++i]!) : 1n;
        if (multiplier < 1n || multiplier > 10000n) throw new Error('Use positive subscripts up to 10,000.');
        const counts = groups.at(-1)!.counts;
        for (const [symbol,n] of source) counts.set(symbol,(counts.get(symbol)||0n)+n*multiplier);
    }
    if (groups.length !== 1) throw new Error('Close all groups.');
    return groups[0]!.counts;
}

const abs = (value:bigint) => value < 0n ? -value : value;
const gcd = (a:bigint,b:bigint):bigint => b ? gcd(b,a%b) : abs(a);

export function balanceEquation(input:string) {
    const sides = input.trim().replace(/\s/g,'').split(/->|→|=/).map(side => side.split('+'));
    const formulas = sides.flat();
    if (sides.length !== 2 || formulas.some(value => !value) || formulas.length > 12 || input.length > 240) throw new Error('Enter reactants -> products with compounds separated by +.');
    const groups = formulas.map(molecule);
    const symbols = [...new Set(groups.flatMap(group => [...group.keys()]))];
    const matrix = symbols.map(symbol => groups.map((group,i) => (group.get(symbol)||0n)*(i < sides[0]!.length ? 1n : -1n)));
    const columns = formulas.length, pivots:number[] = [];
    for (let col=0; col<columns && pivots.length<matrix.length; col++) {
        const row = pivots.length;
        const pivot = matrix.findIndex((values,index) => index >= row && values[col] !== 0n);
        if (pivot < 0) continue;
        [matrix[row],matrix[pivot]] = [matrix[pivot]!,matrix[row]!];
        for (let j=0;j<matrix.length;j++) {
            if (j === row || !matrix[j]![col]!) continue;
            const factor = matrix[j]![col]!, divisor = matrix[row]![col]!;
            let replaced = matrix[j]!.map((value,index) => value*divisor - factor*matrix[row]![index]!);
            const common = replaced.reduce(gcd,0n);
            if (common) replaced = replaced.map(value => value/common);
            matrix[j] = replaced;
        }
        pivots.push(col);
    }
    const free = formulas.map((_,i) => i).filter(i => !pivots.includes(i));
    if (free.length !== 1) throw new Error('This equation needs exactly one independent, non-zero solution.');
    const coefficients = Array<bigint>(columns).fill(0n);
    coefficients[free[0]!] = pivots.reduce((common,col,row) => {
        const divisor = abs(matrix[row]![col]!);
        return common/gcd(common,divisor)*divisor;
    },1n);
    pivots.forEach((col,row) => { coefficients[col] = -matrix[row]![free[0]!]!*coefficients[free[0]!]!/matrix[row]![col]!; });
    if (coefficients.some(value => value <= 0n)) throw new Error('The given sides do not balance with positive coefficients.');
    const divisor = coefficients.reduce(gcd,0n);
    const labels = formulas.map((formula,i) => (coefficients[i]!/divisor === 1n ? '' : String(coefficients[i]!/divisor)) + formula);
    return labels.slice(0,sides[0]!.length).join(' + ') + ' → ' + labels.slice(sides[0]!.length).join(' + ');
}
