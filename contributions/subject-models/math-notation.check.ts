import { inspectLatex, splitMathText, replaceSelection, MATH_KEYS as keys } from './math-notation.js';
function checks(){
 let n=0;function eq(a: unknown,b: unknown){n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)}
 function rejects(fn: () => unknown){n++;let failed=false;try{fn()}catch{failed=true}if(!failed)throw Error("Expected rejection")}
 eq(inspectLatex(String.raw`\frac{1}{2}`).ok,true);
 eq((inspectLatex(String.raw`\frac{1}{2}`) as {balanced:boolean}).balanced,true);
 eq((inspectLatex(String.raw`\sqrt{`) as {balanced:boolean}).balanced,false);
 eq((inspectLatex("}") as {balanced:boolean}).balanced,false);
 eq((inspectLatex(String.raw`\left\{x\right\}`) as {balanced:boolean}).balanced,true);
 for(const cmd of ["href","url","includegraphics","def","gdef","newcommand","let","htmlStyle","htmlData","input","write","csname","catcode"])eq(inspectLatex("\\"+cmd+"{x}").ok,false);
 eq(inspectLatex(String.raw`20\%`).ok,true);eq(inspectLatex("20%").ok,false);
 eq(inspectLatex("x".repeat(4001)).ok,false);eq(inspectLatex("{".repeat(33)).ok,false);eq(inspectLatex("\\pi ".repeat(501)).ok,false);
 eq(inspectLatex("x\u0000").ok,false);
 const text=String.raw`Price $5. Formula: \(x^2\). Then \[\frac{1}{2}\] and $$a+b$$.`;
 const blocks=splitMathText(text);
 eq(blocks.filter(b=>b.kind==="math").length,3);eq(blocks.map(b=>b.kind==="text"?b.text:b.source).join(""),text);
 eq((blocks[1] as {latex:string}).latex,"x^2");eq((blocks[1] as {display:boolean}).display,false);eq((blocks[3] as {display:boolean}).display,true);
 eq(splitMathText("`\\(x\\)`").length,1);eq(splitMathText("```tex\n\\(x\\)\n```").length,1);
 eq(splitMathText("Costs $5 and $10").length,1);eq(splitMathText(String.raw`Unclosed \(x`).length,1);
 eq(splitMathText(String.raw`\\(x\\)`).filter(b=>b.kind==="math").length,0);
 eq(splitMathText("").length,0);rejects(()=>splitMathText("a".repeat(50001)));
 const replaced=replaceSelection("x+2",0,1,String.raw`\frac{#0}{}`);
 eq(replaced.value,String.raw`\frac{x}{}+2`);eq(replaced.selectionStart,7);
 eq(replaceSelection("a",1,1,String.raw`\sqrt{#0}`).value,String.raw`a\sqrt{}`);
 rejects(()=>replaceSelection("x",2,3,"x"));
 for(const k of keys){eq(inspectLatex(k.preview).ok,true);eq((inspectLatex(k.preview) as {balanced:boolean}).balanced,true);eq(inspectLatex(k.template.replace("#0","x")).ok,true);}
 eq(new Set(keys.map(k=>k.id)).size,keys.length);
 return n;
}
console.log('Math notation checks passed:', checks());
