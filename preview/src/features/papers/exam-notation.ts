// Plain Unicode for the PDF text and canvas paths. No model-supplied code,
// CSS, URLs or TeX macros are evaluated. Preserve unknown notation verbatim.
const symbols:Record<string,string>={
 pi:'π',theta:'θ',alpha:'α',beta:'β',gamma:'γ',delta:'δ',Delta:'Δ',lambda:'λ',sigma:'σ',mu:'μ',omega:'ω',Omega:'Ω',
 implies:'⇒',iff:'⇔',le:'≤',leq:'≤',ge:'≥',geq:'≥',pm:'±',mp:'∓',neq:'≠',ne:'≠',int:'∫',sum:'∑',in:'∈',notin:'∉',cup:'∪',cap:'∩',
 cdot:'·',times:'×',div:'÷',approx:'≈',quad:'  ',qquad:'    ',left:'',right:'',infty:'∞',to:'→',dots:'…',ldots:'…',circ:'°',
 phi:'φ',Phi:'Φ',rho:'ρ',nu:'ν',tau:'τ',eta:'η',epsilon:'ε',varepsilon:'ε',propto:'∝',equiv:'≡',
 uparrow:'↑',downarrow:'↓',Rightarrow:'⇒',rightarrow:'→',longrightarrow:'→',
 sin:'sin',cos:'cos',tan:'tan',log:'log',ln:'ln',lim:'lim',exp:'exp',max:'max',min:'min',
 bullet:'•',leftrightarrow:'↔',longleftrightarrow:'↔',rightleftharpoons:'⇌',mapsto:'↦',partial:'∂',nabla:'∇',angle:'∠',perp:'⊥',parallel:'∥',triangle:'△',
 forall:'∀',exists:'∃',subset:'⊂',subseteq:'⊆',emptyset:'∅',setminus:'∖',sim:'∼',cong:'≅',prod:'∏',ell:'ℓ',degree:'°',prime:'′',
 kappa:'κ',chi:'χ',psi:'ψ',xi:'ξ',zeta:'ζ',iota:'ι',Gamma:'Γ',Theta:'Θ',Lambda:'Λ',Sigma:'Σ',Pi:'Π',Psi:'Ψ',mid:'|',vert:'|',
 lfloor:'⌊',rfloor:'⌋',lceil:'⌈',rceil:'⌉',langle:'⟨',rangle:'⟩'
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
 let s=text.replace(degrees,'°').replace(/\\mathbb\{([RNZQC])\}/g,(_,letter:string)=>'ℝℕℤℚℂ'['RNZQC'.indexOf(letter)]!)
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
const degrees=/\^\s*(?:\{\s*\\circ\s*\}|\\circ(?![a-zA-Z]))/g;
const bare=(text:string)=>text.replace(degrees,'°').replace(/\\vec\{([a-zA-Z]{1,2})\}/g,'$1\u20d7')
 .replace(/\\(Rightarrow|rightarrow|rightleftharpoons|leftrightarrow|bullet|times|cdot|pm|leq?|geq?|alpha|beta|gamma|theta|lambda|mu|pi|sigma|omega|Delta|Omega)(?![a-zA-Z])/g,(_,k:string)=>symbols[k]!);
// A $ before a number opens no maths when the next $ follows a space or starts
// another number: that is a list or range of amounts such as "$5, $10".
export function examNotation(text:string){
 return bare(text).replace(/\$\$((?:\\\$|[^$])+)\$\$|(?<!\\)\$(?!\d[^$\n\\^_{}=]*(?:(?<=\s)\$|\$\d))((?:\\\$|[^$\n])+)\$|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]/g,(raw,a,b,c,d)=>{
  if(b&&/^\d[\d,.]*\s+[a-zA-Z]{2,}/.test(b))return raw;
  return linear(a??b??c??d);
 });
}

// Invisible markers for raised, lowered and arrowed text. The PDF writer draws
// them as real superscripts, subscripts and vector arrows; Unicode has no
// form for most of what exam maths needs (e^(2x), R_E, U_(n+1), vector i).
export const SCRIPT={sup:'\uE000',sub:'\uE001',end:'\uE002',vec:'\uE003'} as const;
export type ScriptRun={text:string;style:'normal'|'sup'|'sub'|'vec'};
const markers=/[\uE000-\uE003]/g;
export const hasScripts=(text:string)=>/[\uE000-\uE003]/.test(text);
export const plainText=(text:string)=>text.replace(markers,'');
export function scriptRuns(row:string){
 const runs:ScriptRun[]=[];let style:ScriptRun['style']='normal';
 for(const piece of row.split(/([\uE000-\uE003])/)){
  if(piece===SCRIPT.sup)style='sup';else if(piece===SCRIPT.sub)style='sub';else if(piece===SCRIPT.vec)style='vec';else if(piece===SCRIPT.end)style='normal';
  else if(piece)runs.push({text:piece,style});
 }
 return runs;
}
export const scriptScale=.7;
export function styledWidth(text:string,measure:(t:string)=>number){
 if(!hasScripts(text))return measure(text);
 return scriptRuns(text).reduce((n,r)=>n+measure(r.text)*(r.style==='sup'||r.style==='sub'?scriptScale:1),0);
}
const digitsOnly=(value:string,font:string)=>[...value].map(c=>font['0123456789+-'.indexOf(c)]).join('');
function scriptBody(value:string){
 return value.replace(markers,'').replace(/\s+/g,'')
  .replace(/\^\(?([0-9+-]+)\)?/g,(_,v:string)=>digitsOnly(v,'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻'))
  .replace(/_\(?([0-9+-]+)\)?/g,(_,v:string)=>digitsOnly(v,'₀₁₂₃₄₅₆₇₈₉₊₋'));
}
const nested=String.raw`\(((?:[^()]|\([^()]*\))*)\)|\{([^{}]*)\}`;
// A charge (2H^+, Cu^2+) ends the term; x^2+y does not.
const raised=new RegExp(String.raw`(?<=[\p{L}\p{N})\]}°|⁰-₟\uE002])\^(?:`+nested+String.raw`|([•°]|\d*[+\-−](?![\p{L}\p{N}(√]))|([+\-−]?(?:\d+(?:\.\d+)?|\p{L}{1,2}(?!\p{L}))))`,'gu');
// Only a one-letter symbol (or ∫, log and the like) takes a written subscript,
// so names such as total_score stay as they are.
const lowered=new RegExp(String.raw`(?<=(?<![\p{L}\p{N}_])(?:\p{L}|log|lim|max|min)|[∫∑∏)\]\uE002])_(?:`+nested+String.raw`|([\p{L}\p{N}]{1,3}(?![\p{L}\p{N}_])))`,'gu');
const formula=/(?<=[\p{L})\]])_(\d{1,3})(?![\p{Ll}_\d])/gu;
export function typesetScripts(text:string){
 if(text.length>20_000||!/_|\^|\u20d7/.test(text))return text;
 const wrap=(mark:string,value:string)=>mark+scriptBody(value)+SCRIPT.end;
 return text.replace(/(\p{L}{1,2})\u20d7/gu,(_,v:string)=>SCRIPT.vec+v+SCRIPT.end)
  .replace(lowered,(_,a?:string,b?:string,c?:string)=>wrap(SCRIPT.sub,a??b??c??''))
  .replace(formula,(_,v:string)=>wrap(SCRIPT.sub,v))
  .replace(raised,(_,a?:string,b?:string,c?:string,d?:string)=>wrap(SCRIPT.sup,a??b??c??d??''));
}
