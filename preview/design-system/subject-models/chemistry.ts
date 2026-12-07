type Fraction = {n: bigint; d: bigint};
function absBig(x: bigint): bigint {return x<0n?-x:x}
function gcd(a: bigint,b: bigint): bigint {a=absBig(a);b=absBig(b);while(b!==0n){const t=a%b;a=b;b=t}return a}
function rational(n: bigint,d = 1n): Fraction {if(d===0n)throw new RangeError("Division by zero");const g=gcd(n,d);return d<0n?{n:-n/g,d:-d/g}:{n:n/g,d:d/g}}
function sub(a: Fraction,b: Fraction): Fraction {return rational(a.n*b.d-b.n*a.d,a.d*b.d)}
function mul(a: Fraction,b: Fraction): Fraction {return rational(a.n*b.n,a.d*b.d)}
function div(a: Fraction,b: Fraction): Fraction {return rational(a.n*b.d,a.d*b.n)}
export function parseFormula(input: string): Map<string,bigint> {
  if(typeof input!=="string"||input.length>160)throw new RangeError("Formula must be a short string");
  const formula=input.trim().replace(/\((?:s|l|g|aq)\)$/,"");
  if(!formula)throw new SyntaxError("Empty formula");
  // Only ordinary neutral formulas. No ionic charges, hydrates, isotope labels or leading coefficients.
  const allowed=new Set("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(" "));
  let pos=0;
  function multiplier(){
    const start=pos;
    while(pos<formula.length&&/[0-9]/.test(formula[pos]))pos++;
    if(start===pos)return 1n;
    const raw=formula.slice(start,pos);
    if(raw[0]==="0"||raw.length>4)throw new SyntaxError("Subscript must be 1–9999 without leading zeros");
    return BigInt(raw)
  }
  function group(end: string,depth: number): Map<string,bigint>{
    if(depth>8)throw new RangeError("Formula nesting exceeds 8");
    const counts=new Map<string,bigint>();
    let terms=0;
    while(pos<formula.length&&formula[pos]!==end){
      const ch=formula[pos];
      if(ch==="("||ch==="["){
        pos++;
        const close=ch==="("?")":"]";
        const inner=group(close,depth+1);
        if(formula[pos]!==close)throw new SyntaxError("Unclosed group");
        pos++;
        const factor=multiplier();
        for(const [el,count] of inner)counts.set(el,(counts.get(el)??0n)+factor*count);
      }else if(/[A-Z]/.test(ch)){
        let symbol=formula[pos++];
        if(pos<formula.length&&/[a-z]/.test(formula[pos]))symbol+=formula[pos++];
        if(!allowed.has(symbol))throw new SyntaxError("Unknown element "+symbol);
        const count=multiplier();
        counts.set(symbol,(counts.get(symbol)??0n)+count);
      }else throw new SyntaxError("Unsupported formula token: "+ch);
      terms++;
    }
    if(!terms)throw new SyntaxError("Empty group");
    return counts
  }
  const counts=group("",0);
  if(pos!==formula.length)throw new SyntaxError("Unexpected formula suffix");
  return counts
}
export function balanceEquation(equation: string) {
  if(typeof equation!=="string"||equation.length>1500)throw new RangeError("Equation must be a short string");
  const sides=equation.split(/(?:->|→|=)/);
  if(sides.length!==2)throw new SyntaxError("Enter one reaction arrow (->, → or =)");
  const reactants=sides[0].split("+").map(s=>s.trim());
  const products=sides[1].split("+").map(s=>s.trim());
  const formulas=[...reactants,...products];
  if(formulas.length<2||formulas.length>14)throw new RangeError("Use at most 14 chemical species");
  if(new Set(formulas).size!==formulas.length)throw new SyntaxError("Repeated species are unsupported");
  const parsed=formulas.map(parseFormula);
  const elements=[...new Set(parsed.flatMap(m=>[...m.keys()]))].sort();
  if(elements.length>30)throw new RangeError("Use at most 30 distinct elements");
  const original=elements.map(e=>parsed.map((m,i)=>(m.get(e)??0n)*(i<reactants.length?1n:-1n)));
  for(const row of original){
    if(!row.some(x=>x>0n)||!row.some(x=>x<0n))throw new RangeError("An element is present on only one side");
  }
  // Exact rational reduced row echelon form. Only unique one-dimensional balances are supported.
  const matrix=original.map(row=>row.map(x=>rational(x)));
  const pivots: number[]=[];
  let rank=0;
  for(let col=0;col<formulas.length&&rank<matrix.length;col++){
    const pivot=matrix.findIndex((row,i)=>i>=rank&&row[col].n!==0n);
    if(pivot<0)continue;
    [matrix[rank],matrix[pivot]]=[matrix[pivot],matrix[rank]];
    const divisor=matrix[rank][col];
    matrix[rank]=matrix[rank].map(x=>div(x,divisor));
    for(let i=0;i<matrix.length;i++){
      if(i===rank)continue;
      const factor=matrix[i][col];
      if(factor.n!==0n)matrix[i]=matrix[i].map((x,j)=>sub(x,mul(factor,matrix[rank][j])));
    }
    pivots.push(col);
    rank++;
  }
  const free=formulas.map((_,i)=>i).filter(i=>!pivots.includes(i));
  if(free.length!==1)throw new RangeError(free.length===0?"No nonzero balance exists":"Multiple independent balances exist; specify a more constrained reaction");
  const solution=formulas.map(()=>rational(0n));
  solution[free[0]]=rational(1n);
  for(let i=0;i<pivots.length;i++)solution[pivots[i]]=rational(-matrix[i][free[0]].n,matrix[i][free[0]].d);
  let lcm=1n;
  for(const x of solution)lcm=lcm/gcd(lcm,x.d)*x.d;
  let coefficients=solution.map(x=>x.n*(lcm/x.d));
  if(coefficients.every(x=>x<0n))coefficients=coefficients.map(x=>-x);
  if(coefficients.some(x=>x<=0n))throw new RangeError("No strictly positive balance for all listed species");
  const common=coefficients.reduce(gcd);
  coefficients=coefficients.map(x=>x/common);
  if(coefficients.some(x=>x>1000000n))throw new RangeError("Balance exceeds supported coefficient size");
  const elementCounts=elements.map((element,index)=>{
    const row=original[index];
    const left=row.slice(0,reactants.length).reduce((sum,x,i)=>sum+x*coefficients[i],0n);
    const right=row.slice(reactants.length).reduce((sum,x,i)=>sum-x*coefficients[reactants.length+i],0n);
    if(left!==right)throw new Error("Internal conservation check failed");
    return {element,reactants:left.toString(),products:right.toString()};
  });
  const render=(f: string,i: number)=>(coefficients[i]===1n?"":coefficients[i].toString()+" ")+f;
  return {original:equation,balanced:reactants.map(render).join(" + ")+" → "+products.map((f,i)=>render(f,reactants.length+i)).join(" + "),reactants,products,coefficients:coefficients.map(Number),elementCounts};
}
