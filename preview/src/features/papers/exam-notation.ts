// Plain Unicode for the PDF text and canvas paths. No model-supplied code,
// CSS, URLs or TeX macros are evaluated. Preserve unknown notation verbatim.
const symbols:Record<string,string>={
 pi:'π',theta:'θ',alpha:'α',beta:'β',gamma:'γ',delta:'δ',Delta:'Δ',lambda:'λ',sigma:'σ',mu:'μ',omega:'ω',Omega:'Ω',
 implies:'⇒',iff:'⇔',le:'≤',leq:'≤',ge:'≥',geq:'≥',pm:'±',mp:'∓',neq:'≠',ne:'≠',int:'∫',sum:'∑',in:'∈',notin:'∉',cup:'∪',cap:'∩',
 cdot:'·',times:'×',div:'÷',approx:'≈',quad:'  ',qquad:'    ',left:'',right:'',infty:'∞',to:'→',dots:'…',ldots:'…',circ:'°',
 phi:'φ',Phi:'Φ',rho:'ρ',nu:'ν',tau:'τ',eta:'η',epsilon:'ε',varepsilon:'ε',propto:'∝',equiv:'≡',
 uparrow:'↑',downarrow:'↓',Rightarrow:'⇒',rightarrow:'→',longrightarrow:'→',
 sin:'sin',cos:'cos',tan:'tan',log:'log',ln:'ln',lim:'lim',exp:'exp',max:'max',min:'min'
};
// Bracket only what would otherwise read differently.
const group=(t:string)=>/^\(.*\)$|^[^\s+\-−×·/=]+$|^-[^\s+\-−×·/=]+$/.test(t)?t:'('+t+')';
function fraction(_:string,top:string,bottom:string,at:number,all:string){
 const out=group(top.trim())+'/'+group(bottom.trim());
 const before=all[at-1]??'',after=all.slice(at+_.length)[0]??'';
 return /[\p{L}\p{N})]/u.test(before)||/[\p{L}\p{N}(^_]/u.test(after)?'('+out+')':out;
}
function linear(text:string){
 if(text.length>4000)return text;
 let s=text.replace(/\^\s*(?:\{\s*\\circ\s*\}|\\circ(?![a-zA-Z]))/g,'°').replace(/\\mathbb\{([RNZQC])\}/g,(_,letter:string)=>'ℝℕℤℚℂ'['RNZQC'.indexOf(letter)]!)
  .replace(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g,(_,t:string)=>'{ '+t.replace(/&/g,' for ').replace(/\\\\/g,'; ')+' }')
  .replace(/\\begin\{pmatrix\}([\s\S]*?)\\end\{pmatrix\}/g,(_,t:string)=>'('+t.replace(/\\\\/g,'; ').replace(/&/g,', ')+')')
  .replace(/\\bar\{([a-zA-Z])\}/g,'$1\u0304').replace(/\\vec\{([a-zA-Z]{1,2})\}/g,'$1\u20d7').replace(/\\([a-zA-Z]+)(?![a-zA-Z])/g,(m,k)=>Object.hasOwn(symbols,k)?symbols[k]!:m).replace(/\\([%$&#])/g,'$1').replace(/\\[,;: ]/g,' ');
 for(let i=0;i<12;i++){
  const before=s;
  s=s.replace(/\\(?:dfrac|tfrac|frac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,fraction)
   .replace(/\\sqrt\{([^{}]+)\}/g,'√($1)').replace(/\\(?:text|mathrm|mathbf)\{([^{}]*)\}/g,'$1')
   .replace(/([_^])(?:\{([^{}]+)\}|([0-9]))/g,(_,op,group,digit)=>{
    const value=group??digit;
    if(!/^[0-9+-]+$/.test(value))return op+'('+value+')';
    const font=op==='^'?'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻':'₀₁₂₃₄₅₆₇₈₉₊₋';
    return [...value].map(c=>font['0123456789+-'.indexOf(c)]).join('');
   });
  if(s===before)break;
 }
 return s;
}
// Models often leave these outside maths delimiters, where they can only be TeX.
const bare=(text:string)=>text.replace(/\\vec\{([a-zA-Z]{1,2})\}/g,'$1\u20d7').replace(/\\Rightarrow(?![a-zA-Z])/g,'⇒');
// A $ before a number opens no maths when the next $ follows a space or starts
// another number: that is a list or range of amounts such as "$5, $10".
export function examNotation(text:string){
 return bare(text).replace(/\$\$((?:\\\$|[^$])+)\$\$|(?<!\\)\$(?!\d[^$\n\\^_{}=]*(?:(?<=\s)\$|\$\d))((?:\\\$|[^$\n])+)\$|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]/g,(raw,a,b,c,d)=>{
  if(b&&/^\d[\d,.]*\s+[a-zA-Z]{2,}/.test(b))return raw;
  return linear(a??b??c??d);
 });
}
