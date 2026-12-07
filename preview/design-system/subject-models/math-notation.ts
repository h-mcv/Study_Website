export type MathInspection = {ok: true; balanced: boolean} | {ok: false; reason: string};
export type MathSegment = {kind: 'text'; text: string} | {kind: 'math'; latex: string; display: boolean; source: string};
export type MathKey = {group: string; id: string; label: string; template: string; preview: string};
export function inspectLatex(source: string): MathInspection {
 if(typeof source!=="string"||source.length>4000)return {ok:false,reason:"Formula exceeds the supported size."};
 for (let index = 0; index < source.length; index++) {
  const code = source.charCodeAt(index);
  if ((code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127) {
   return {ok:false,reason:"Unsupported control character."};
  }
 }
 // Do not permit document commands, custom macro definitions or external resources.
 const blocked=/\\(?:def|gdef|edef|xdef|let|futurelet|newcommand|renewcommand|providecommand|global|includegraphics|href|url|htmlClass|htmlId|htmlStyle|htmlData|input|include|write|read|openin|openout|catcode|csname|endcsname|require|usepackage|documentclass|special|unicode|char|verb|verb\*)(?![A-Za-z])/u;
 if(blocked.test(source))return {ok:false,reason:"Document, custom macro or external-resource commands are not supported."};
 if(/(^|[^\\])%/u.test(source))return {ok:false,reason:"Use an escaped percent sign (\\%) in mathematics."};
 let depth=0,commands=0,balanced=true;
 for(let i=0;i<source.length;i++){
   const ch=source[i];
   if(ch==="\\"){
     if(++commands>500)return {ok:false,reason:"Formula contains too many commands."};
     if(i+1<source.length)i++;
   }else if(ch==="{"){if(++depth>32)return {ok:false,reason:"Formula is nested too deeply."};}
   else if(ch==="}"){if(--depth<0){balanced=false;depth=0;}}
 }
 return {ok:true,balanced:balanced&&depth===0};
}
export function splitMathText(source: string): MathSegment[] {
 if(typeof source!=="string"||source.length>50000)throw RangeError("Content exceeds 50,000 characters");
 const result: MathSegment[]=[];
 const escaped=(i: number)=>{let count=0;for(let j=i-1;j>=0&&source[j]==="\\";j--)count++;return count%2===1;};
 const delims: readonly (readonly [string,string,boolean])[]=[["\\[","\\]",true],["\\(","\\)",false],["$$","$$",true]];
 let plainStart=0,i=0;
 while(i<source.length){
   // Skip fenced and inline code, leaving it as literal text.
   if(source[i]==="`"&&!escaped(i)){
     let size=1;while(source[i+size]==="`")size++;
     const token="`".repeat(size);let end=i+size;
     while(end<source.length){const at=source.indexOf(token,end);if(at<0){end=source.length;break;}if(source[at-1]!=="`"&&source[at+size]!=="`"){end=at+size;break;}end=at+size;}
     i=end;continue;
   }
   const d=!escaped(i)?delims.find(([open])=>source.startsWith(open,i)):undefined;
   if(!d){i++;continue;}
   const [open,close,display]=d;let end=source.indexOf(close,i+open.length);
   while(end>=0&&escaped(end))end=source.indexOf(close,end+close.length);
   if(end<0){i+=open.length;continue;}
   const latex=source.slice(i+open.length,end);
   if(!latex.trim()||latex.length>4000){i=end+close.length;continue;}
   if(i>plainStart)result.push({kind:"text",text:source.slice(plainStart,i)});
   result.push({kind:"math",latex,display,source:source.slice(i,end+close.length)});
   i=end+close.length;plainStart=i;
   if(result.length>=400)throw RangeError("Too many mathematical segments");
 }
 if(plainStart<source.length)result.push({kind:"text",text:source.slice(plainStart)});
 return result;
}
export function replaceSelection(source: string,start: number,end: number,template: string) {
 if(typeof source!=="string"||source.length>4000||!Number.isInteger(start)||!Number.isInteger(end)||start<0||start>end||end>source.length||typeof template!=="string"||template.length>500)throw RangeError("Invalid formula edit");
 const selected=source.slice(start,end);
 const marker="#0",at=template.indexOf(marker);
 const inserted=at<0?template:template.slice(0,at)+selected+template.slice(at+marker.length);
 const value=source.slice(0,start)+inserted+source.slice(end);
 if(value.length>4000)throw RangeError("Formula exceeds size limit");
 const cursor=at<0?start+inserted.length:start+at+selected.length;
 return {value,selectionStart:cursor,selectionEnd:cursor};
}
export const MATH_KEYS: readonly MathKey[] = [
  {
    "group": "basic",
    "id": "frac",
    "label": "Fraction",
    "template": "\\frac{#0}{}",
    "preview": "\\frac{a}{b}"
  },
  {
    "group": "basic",
    "id": "power",
    "label": "Power",
    "template": "{#0}^{}",
    "preview": "x^2"
  },
  {
    "group": "basic",
    "id": "subscript",
    "label": "Subscript",
    "template": "{#0}_{}",
    "preview": "x_1"
  },
  {
    "group": "basic",
    "id": "sqrt",
    "label": "Square root",
    "template": "\\sqrt{#0}",
    "preview": "\\sqrt{x}"
  },
  {
    "group": "basic",
    "id": "root",
    "label": "Nth root",
    "template": "\\sqrt[3]{#0}",
    "preview": "\\sqrt[3]{x}"
  },
  {
    "group": "basic",
    "id": "abs",
    "label": "Absolute value",
    "template": "\\left|#0\\right|",
    "preview": "\\left|x\\right|"
  },
  {
    "group": "basic",
    "id": "times",
    "label": "Multiply",
    "template": "\\times ",
    "preview": "\\times"
  },
  {
    "group": "basic",
    "id": "divide",
    "label": "Divide",
    "template": "\\div ",
    "preview": "\\div"
  },
  {
    "group": "basic",
    "id": "pm",
    "label": "Plus or minus",
    "template": "\\pm ",
    "preview": "\\pm"
  },
  {
    "group": "basic",
    "id": "pi",
    "label": "Pi",
    "template": "\\pi ",
    "preview": "\\pi"
  },
  {
    "group": "functions",
    "id": "sin",
    "label": "Sine",
    "template": "\\sin\\left(#0\\right)",
    "preview": "\\sin x"
  },
  {
    "group": "functions",
    "id": "cos",
    "label": "Cosine",
    "template": "\\cos\\left(#0\\right)",
    "preview": "\\cos x"
  },
  {
    "group": "functions",
    "id": "tan",
    "label": "Tangent",
    "template": "\\tan\\left(#0\\right)",
    "preview": "\\tan x"
  },
  {
    "group": "functions",
    "id": "asin",
    "label": "Inverse sine",
    "template": "\\sin^{-1}\\left(#0\\right)",
    "preview": "\\sin^{-1}x"
  },
  {
    "group": "functions",
    "id": "acos",
    "label": "Inverse cosine",
    "template": "\\cos^{-1}\\left(#0\\right)",
    "preview": "\\cos^{-1}x"
  },
  {
    "group": "functions",
    "id": "atan",
    "label": "Inverse tangent",
    "template": "\\tan^{-1}\\left(#0\\right)",
    "preview": "\\tan^{-1}x"
  },
  {
    "group": "functions",
    "id": "ln",
    "label": "Natural logarithm",
    "template": "\\ln\\left(#0\\right)",
    "preview": "\\ln x"
  },
  {
    "group": "functions",
    "id": "log",
    "label": "Logarithm",
    "template": "\\log_{10}\\left(#0\\right)",
    "preview": "\\log_{10}x"
  },
  {
    "group": "functions",
    "id": "exp",
    "label": "Exponential",
    "template": "e^{#0}",
    "preview": "e^x"
  },
  {
    "group": "calculus",
    "id": "derivative",
    "label": "Derivative",
    "template": "\\frac{d}{dx}\\left(#0\\right)",
    "preview": "\\frac{dy}{dx}"
  },
  {
    "group": "calculus",
    "id": "integral",
    "label": "Integral",
    "template": "\\int #0\\,dx",
    "preview": "\\int f(x)\\,dx"
  },
  {
    "group": "calculus",
    "id": "definite",
    "label": "Definite integral",
    "template": "\\int_{a}^{b} #0\\,dx",
    "preview": "\\int_a^b"
  },
  {
    "group": "calculus",
    "id": "limit",
    "label": "Limit",
    "template": "\\lim_{x\\to 0} #0",
    "preview": "\\lim_{x\\to 0}"
  },
  {
    "group": "calculus",
    "id": "sum",
    "label": "Summation",
    "template": "\\sum_{n=1}^{N} #0",
    "preview": "\\sum_{n=1}^{N}"
  },
  {
    "group": "calculus",
    "id": "infinity",
    "label": "Infinity",
    "template": "\\infty ",
    "preview": "\\infty"
  },
  {
    "group": "statistics",
    "id": "choose",
    "label": "Combination",
    "template": "\\binom{#0}{k}",
    "preview": "\\binom{n}{k}"
  },
  {
    "group": "statistics",
    "id": "mean",
    "label": "Mean",
    "template": "\\bar{#0}",
    "preview": "\\bar{x}"
  },
  {
    "group": "statistics",
    "id": "sigma",
    "label": "Sigma",
    "template": "\\sigma ",
    "preview": "\\sigma"
  },
  {
    "group": "statistics",
    "id": "prob",
    "label": "Probability",
    "template": "P\\left(#0\\right)",
    "preview": "P(A)"
  },
  {
    "group": "statistics",
    "id": "le",
    "label": "Less than or equal",
    "template": "\\le ",
    "preview": "\\le"
  },
  {
    "group": "statistics",
    "id": "ge",
    "label": "Greater than or equal",
    "template": "\\ge ",
    "preview": "\\ge"
  },
  {
    "group": "vectors",
    "id": "vec",
    "label": "Vector",
    "template": "\\vec{#0}",
    "preview": "\\vec{v}"
  },
  {
    "group": "vectors",
    "id": "dot",
    "label": "Dot product",
    "template": "\\cdot ",
    "preview": "\\cdot"
  },
  {
    "group": "vectors",
    "id": "matrix",
    "label": "2 × 2 matrix",
    "template": "\\begin{pmatrix}#0 & 0\\\\0 & 1\\end{pmatrix}",
    "preview": "\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}"
  },
  {
    "group": "vectors",
    "id": "theta",
    "label": "Theta",
    "template": "\\theta ",
    "preview": "\\theta"
  },
  {
    "group": "vectors",
    "id": "alpha",
    "label": "Alpha",
    "template": "\\alpha ",
    "preview": "\\alpha"
  },
  {
    "group": "vectors",
    "id": "lambda",
    "label": "Lambda",
    "template": "\\lambda ",
    "preview": "\\lambda"
  },
  {
    "group": "vectors",
    "id": "delta",
    "label": "Delta",
    "template": "\\Delta ",
    "preview": "\\Delta"
  },
  {
    "group": "vectors",
    "id": "unit",
    "label": "Units",
    "template": "\\,\\mathrm{#0}",
    "preview": "\\mathrm{m\\,s^{-2}}"
  }
];
