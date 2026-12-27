import {examNotation,scriptRuns,typesetScripts} from './exam-notation.ts';

// Rebuild a model's diagram from an allowlist. Nothing is copied through: each
// element and value is checked, and no script, link or external resource can
// survive. Models style diagrams with <style> classes, gradients and arrow
// markers, so those are resolved here into plain checked attributes; dropping
// them left networks without edges and graphs without arrows.
const allowedSvg=new Set(['svg','g','path','line','polyline','polygon','rect','circle','ellipse','text','tspan','title','desc']);
const shapes=new Set(['path','polygon','rect','circle','ellipse','polyline']);
const attributes=new Set(['x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','width','height','stroke-width','font-size','dx','dy','opacity','fill-opacity','stroke-opacity']);
const words:Record<string,readonly string[]>={'text-anchor':['start','middle','end'],'dominant-baseline':['middle','central','hanging','alphabetic'],'font-weight':['normal','bold','400','500','600','700','800'],'font-style':['normal','italic'],'stroke-linecap':['round','butt','square'],'stroke-linejoin':['round','miter','bevel']};
const styleable=new Set([...attributes,...Object.keys(words),'fill','stroke','stroke-dasharray','marker-start','marker-end']);
const numeric=/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const safeNumber=(v:string)=>numeric.test(v)&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=10000;
const safeList=(v:string,max=1000)=>v.length<=max&&v.trim().split(/[\s,]+/).every(safeNumber);
const color=/^(?:none|black|white|(?:dark|light|dim|slate)?gr[ae]y|(?:dark|light|steel|sky)?blue|(?:dark|light)?green|(?:dark)?red|(?:dark)?orange|crimson|navy|teal|purple|silver|yellow|gold|brown|pink|magenta|cyan|indigo|violet|maroon|olive|#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[01]?(?:\.\d+)?\s*)?\))$/i;

type Rule={tag:string;name:string;values:[string,string][]};
function declarations(text:string){
 const values:[string,string][]=[];
 for(const part of text.split(';')){
  const at=part.indexOf(':');if(at<0)continue;
  const key=part.slice(0,at).trim().toLowerCase(),value=part.slice(at+1).replace(/!important/i,'').trim();
  if(key==='font'){
   const size=/(\d+(?:\.\d+)?)p[xt]/.exec(value)?.[1];
   if(size)values.push(['font-size',size]);
   if(/\bbold\b|\b[6-8]00\b/.test(value))values.push(['font-weight','bold']);
  }else if(styleable.has(key))values.push([key,value]);
 }
 return values;
}
function styleRules(source:Element){
 const css=Array.from(source.querySelectorAll('style'),s=>s.textContent??'').join('\n').slice(0,20_000).replace(/\/\*[\s\S]*?\*\//g,'');
 const rules:Rule[]=[];
 for(const [,selectors,body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
  const values=declarations(body!);if(!values.length)continue;
  for(const selector of selectors!.split(',')){
   const m=/^([a-z]*)(?:\.([\w-]+))?$/i.exec(selector.trim());
   if(m&&(m[1]||m[2])&&rules.length<200)rules.push({tag:m[1]!,name:m[2]??'',values});
  }
 }
 // Element rules first, then classes, then element.class.
 const weight=(r:Rule)=>(r.name?2:0)+(r.tag?1:0);
 return rules.sort((a,b)=>weight(a)-weight(b));
}
type Point=[number,number];
/** The first and last direction of a path, for its arrowheads. */
function pathEnds(d:string){
 const tokens=d.match(/[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g)??[];
 const arity:Record<string,number>={m:2,l:2,h:1,v:1,c:6,s:4,q:4,t:2,a:7,z:0};
 let at:Point=[0,0],opened:Point=[0,0],command='',i=0,first:[Point,Point]|undefined,last:[Point,Point]|undefined;
 const same=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1];
 while(i<tokens.length&&i<6000){
  if(/^[A-Za-z]$/.test(tokens[i]!))command=tokens[i++]!;
  const key=command.toLowerCase(),n=arity[key];if(n===undefined)break;
  const v=tokens.slice(i,i+n).map(Number);if(v.length<n||!v.every(Number.isFinite))break;i+=n;
  const rel=command!==command.toUpperCase(),abs=(x:number,y:number):Point=>rel?[at[0]+x,at[1]+y]:[x,y];
  const from=at;let to:Point,start:Point,end:Point;
  if(key==='z'){to=opened;start=to;end=from;command='';}
  else if(key==='h'){to=[rel?at[0]+v[0]!:v[0]!,at[1]];start=to;end=from;}
  else if(key==='v'){to=[at[0],rel?at[1]+v[0]!:v[0]!];start=to;end=from;}
  else{
   to=abs(v[n-2]!,v[n-1]!);
   if(key==='c'){start=abs(v[0]!,v[1]!);end=abs(v[2]!,v[3]!);}
   else if(key==='q'||key==='s'){start=abs(v[0]!,v[1]!);end=start;}
   else{start=to;end=from;}
  }
  at=to;
  if(key==='m'){opened=to;command=rel?'l':'L';continue;}
  first??=[from,same(start,from)?to:start];
  last=[same(end,to)?from:end,to];
 }
 return {first,last};
}
function ends(el:Element):{first?:[Point,Point]|undefined;last?:[Point,Point]|undefined}{
 const value=(k:string)=>Number(el.getAttribute(k)??0);
 if(el.localName==='line'){const a:Point=[value('x1'),value('y1')],b:Point=[value('x2'),value('y2')];return {first:[a,b] as [Point,Point],last:[a,b] as [Point,Point]};}
 if(el.localName==='path')return pathEnds(el.getAttribute('d')??'');
 const n=(el.getAttribute('points')??'').trim().split(/[\s,]+/).map(Number),points:Point[]=[];
 for(let i=0;i+1<n.length;i+=2)points.push([n[i]!,n[i+1]!]);
 return points.length<2?{}:{first:[points[0]!,points[1]!] as [Point,Point],last:[points.at(-2)!,points.at(-1)!] as [Point,Point]};
}
/** A filled triangle pointing from `from` to `tip`. */
function arrowhead(document:Document,from:Point,tip:Point,width:number,ink:string,transform:string|null){
 const dx=tip[0]-from[0],dy=tip[1]-from[1],length=Math.hypot(dx,dy);
 if(!length)return null;
 const size=Math.max(8,width*4),ux=dx/length,uy=dy/length,bx=tip[0]-ux*size,by=tip[1]-uy*size;
 const head=document.createElementNS('http://www.w3.org/2000/svg','polygon');
 head.setAttribute('points',[tip[0],tip[1],bx-uy*size*.45,by+ux*size*.45,bx+uy*size*.45,by-ux*size*.45].map(v=>v.toFixed(2)).join(' '));
 head.setAttribute('fill',ink);if(transform)head.setAttribute('transform',transform);
 return head;
}
export function sanitizedExamSvg(source:Element){
 const ns='http://www.w3.org/2000/svg',document=source.ownerDocument;
 const view=(source.getAttribute('viewBox')??'').trim().split(/[\s,]+/).map(Number);
 if(view.length!==4||!view.every(Number.isFinite)||view.some(n=>Math.abs(n)>10000)||view[2]!<=0||view[3]!<=0)throw Error('An examination diagram needs a valid viewBox.');
 const width=view[2]!,height=view[3]!,ratio=width/height;
 if(ratio<.25||ratio>5)throw Error('An examination diagram has an unreadable aspect ratio.');
 const rules=styleRules(source);
 const gradients=new Map<string,string>();
 for(const g of Array.from(source.querySelectorAll('*')).filter(e=>/gradient$/i.test(e.localName))){
  const stop=g.querySelector('stop');
  const value=stop?.getAttribute('stop-color')??declarationValue(stop?.getAttribute('style')??'','stop-color');
  if(g.id&&value&&color.test(value.trim()))gradients.set(g.id,value.trim());
 }
 function styles(el:Element){
  const out=new Map<string,string>();
  for(const a of Array.from(el.attributes))out.set(a.localName,a.value.trim());
  const classes=(el.getAttribute('class')??'').split(/\s+/);
  for(const rule of rules)if((!rule.tag||rule.tag===el.localName)&&(!rule.name||classes.includes(rule.name)))for(const [k,v] of rule.values)out.set(k,v);
  for(const [k,v] of declarations(el.getAttribute('style')??''))out.set(k,v);
  return out;
 }
 let count=0;
 function text(value:string,into:Element){
  const runs=scriptRuns(typesetScripts(examNotation(value)));
  if(!runs.some(r=>r.style!=='normal')){into.append(document.createTextNode(examNotation(value)));return;}
  let shift=0;
  for(const run of runs){
   const span=document.createElementNS(ns,'tspan');
   const small=run.style!=='normal',target=run.style==='sub'?.2:small?-.45:0;
   if(small)span.setAttribute('font-size','70%');
   const dy=(target-shift)*(small?1:.7);
   if(dy)span.setAttribute('dy',dy.toFixed(3)+'em');
   shift=target;
   span.textContent=run.style==='vec'?run.text+'→':run.text;
   into.append(span);
  }
 }
 function copy(el:Element,depth:number,inherited:string):Element[]{
  const tag=el.localName;
  if(depth>16||++count>1800||!allowedSvg.has(tag))return [];
  const out=document.createElementNS(ns,tag),markers:string[]=[];
  for(const [k,raw] of styles(el)){
   let v=raw;
   if(attributes.has(k)){
    v=v.replace(/(?<=\d)\s*p[xt]$/i,'');
    const percent=/^(\d+(?:\.\d+)?)%$/.exec(v);
    if(percent&&depth&&['x','y','width','height'].includes(k))v=String(Number(percent[1])/100*(k==='x'||k==='width'?width:height));
    if(safeNumber(v))out.setAttribute(k,v);
   }else if(k==='fill'||k==='stroke'){
    const gradient=/^url\(\s*['"]?#([\w-]+)['"]?\s*\)/.exec(v)?.[1];
    if(gradient)v=gradients.get(gradient)??'none';
    if(v==='transparent')v='none';
    if(v==='currentColor')v='black';
    if(color.test(v))out.setAttribute(k,v);
   }
   else if(k==='d'&&v.length<=18000&&/^[MmLlHhVvCcSsQqTtAaZz0-9eE+.,\s-]+$/.test(v))out.setAttribute(k,v);
   else if(k==='points'&&safeList(v,18000))out.setAttribute(k,v);
   else if(k==='stroke-dasharray'){const list=v.replace(/px/g,'');if(safeList(list,18000))out.setAttribute(k,list);}
   else if(k==='transform'&&v.length<=200&&/^(?:(?:translate|scale|rotate|matrix|skewX|skewY)\(\s*[-+0-9.eE,\s]+\)\s*)+$/.test(v))out.setAttribute(k,v);
   else if(words[k]?.includes(v))out.setAttribute(k,v);
   else if((k==='marker-end'||k==='marker-start')&&v!=='none')markers.push(k);
  }
  const ink=out.getAttribute('stroke')??inherited;
  for(const child of Array.from(el.childNodes)){
   if(child.nodeType===1)out.append(...copy(child as Element,depth+1,ink));
   else if(child.nodeType===3&&['text','tspan'].includes(tag))text((child.textContent??'').slice(0,2000),out);
   else if(child.nodeType===3&&['title','desc'].includes(tag))out.append(document.createTextNode((child.textContent??'').slice(0,2000)));
  }
  const added:Element[]=[out];
  if(markers.length&&ink&&ink!=='none'&&['line','path','polyline'].includes(tag)){
   const {first,last}=ends(out),size=Number(out.getAttribute('stroke-width')??1.5),turn=out.getAttribute('transform');
   for(const marker of markers){
    const head=marker==='marker-end'?last&&arrowhead(document,last[0],last[1],size,ink,turn):first&&arrowhead(document,first[1],first[0],size,ink,turn);
    if(head)added.push(head);
   }
  }
  // An unsupported paint would otherwise fill the shape solid black.
  if(shapes.has(tag)&&!out.hasAttribute('fill')&&styles(el).has('fill'))out.setAttribute('fill','none');
  return added;
 }
 const safe=copy(source,0,'')[0];
 if(!safe)throw Error('Invalid examination diagram.');
 if(!safe.querySelector('path,line,polyline,polygon,rect,circle,ellipse,text'))return null;
 safe.setAttribute('xmlns',ns);safe.setAttribute('viewBox',view.join(' '));
 safe.setAttribute('width',String(width));safe.setAttribute('height',String(height));
 safe.setAttribute('font-family','Arial, sans-serif');
 const svg=new XMLSerializer().serializeToString(safe);
 if(svg.length>100_000)throw Error('An examination diagram is too complex.');
 return {svg,ratio};
}
function declarationValue(style:string,name:string){
 return style.split(';').map(part=>part.split(':')).find(part=>part[0]?.trim().toLowerCase()===name)?.[1]?.trim();
}
