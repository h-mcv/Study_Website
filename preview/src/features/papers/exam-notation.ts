// Plain Unicode for the PDF text and canvas paths. No model-supplied code,
// CSS, URLs or TeX macros are evaluated. Preserve unknown notation verbatim.
const symbols:Record<string,string>={
 pi:'π',theta:'θ',alpha:'α',beta:'β',gamma:'γ',delta:'δ',Delta:'Δ',lambda:'λ',sigma:'σ',mu:'μ',omega:'ω',Omega:'Ω',
 implies:'⇒',iff:'⇔',le:'≤',leq:'≤',ge:'≥',geq:'≥',pm:'±',mp:'∓',neq:'≠',ne:'≠',int:'∫',sum:'∑',in:'∈',notin:'∉',cup:'∪',cap:'∩',
 cdot:'·',times:'×',div:'÷',approx:'≈',quad:'  ',qquad:'    ',left:'',right:'',infty:'∞',to:'→',dots:'…',ldots:'…',circ:'°',
 sin:'sin',cos:'cos',tan:'tan',log:'log',ln:'ln',lim:'lim',exp:'exp',max:'max',min:'min'
};
function linear(text:string){
 if(text.length>4000)return text;
 let s=text.replace(/\\mathbb\{([RNZQC])\}/g,(_,letter:string)=>'ℝℕℤℚℂ'['RNZQC'.indexOf(letter)]!)
  .replace(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g,(_,t:string)=>'{ '+t.replace(/&/g,' for ').replace(/\\\\/g,'; ')+' }')
  .replace(/\\begin\{pmatrix\}([\s\S]*?)\\end\{pmatrix\}/g,(_,t:string)=>'('+t.replace(/\\\\/g,'; ').replace(/&/g,', ')+')')
  .replace(/\\([a-zA-Z]+)\b/g,(m,k)=>Object.hasOwn(symbols,k)?symbols[k]!:m).replace(/\\[,;: ]/g,' ');
 for(let i=0;i<12;i++){
  const before=s;
  s=s.replace(/\\(?:dfrac|tfrac|frac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,'(($1)/($2))')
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
export function examNotation(text:string){
 return text.replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]/g,(raw,a,b,c,d)=>{
  if(b&&/^\d[\d,.]*\s+[a-zA-Z]{2,}/.test(b))return raw;
  return linear(a??b??c??d);
 });
}
