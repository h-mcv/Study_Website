import { legacyRasterUrl } from '../flashcards/legacy-raster.ts';

/** Accept a bounded legacy-compatible HTML dialect without rewriting saved notes.
 * No external resources, event handlers, arbitrary CSS, executable URLs or custom elements.
 */
const tags=new Set(['p','div','span','b','strong','i','em','u','s','strike','sub','sup','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','br','hr','font','table','tbody','thead','tfoot','tr','td','th','img']);
const voidTags=new Set(['br','hr','img']);
const fonts=new Set(['aptos','arial','calibri','georgia','times new roman','verdana']);
const align=/^(left|right|center|justify)$/;
const color=/^#[0-9a-f]{6}$/i;
function safeStyle(value:string){
 const seen=new Set<string>();
 for(const declaration of value.split(';')){
  if(!declaration.trim())continue;
  const pair=/^\s*([a-z-]+)\s*:\s*([^:;]+?)\s*$/.exec(declaration);
  if(!pair)return false;
  const property=pair[1]!,v=pair[2]!;
  if(seen.has(property))return false;
  seen.add(property);
  if(property==='text-align'&&align.test(v))continue;
  if((property==='color'||property==='background-color')&&(color.test(v)||/^rgb\(\s*(?:\d{1,3}\s*,\s*){2}\d{1,3}\s*\)$/.test(v)&&v.match(/\d+/g)!.every(n=>Number(n)<=255)))continue;
  if(property==='font-family'&&fonts.has(v.replace(/^["']|["']$/g,'').toLowerCase()))continue;
  if(property==='font-size'&&/^(?:[89]|[1-5]\d|6[0-4])px$/.test(v))continue;
  if(property==='max-width'&&v==='100%')continue;
  if(property==='height'&&v==='auto')continue;
  return false;
 }
 return seen.size>0;
}
function attributes(tag:string,source:string){
 const seen=new Set<string>();
 let remaining=source;
 while(remaining.trim()){
  const m=/^\s+([a-z][a-z-]*)="([^"<>]*)"/.exec(remaining);
  if(!m)return false;
  const key=m[1]!,value=m[2]!;
  if(seen.has(key)||Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127))return false;
  seen.add(key);
  if(key==='style'&&safeStyle(value)){}
  else if(key==='align'&&['p','div','h1','h2','h3','h4','h5','h6','td','th'].includes(tag)&&align.test(value)){}
  else if(tag==='font'&&((key==='face'&&fonts.has(value.toLowerCase()))||(key==='size'&&/^[1-7]$/.test(value))||(key==='color'&&color.test(value)))){}
  else if(tag==='img'&&((key==='src'&&legacyRasterUrl(value)!==null)||(key==='alt'&&value.length<=250))) {}
  else if((tag==='td'||tag==='th')&&(key==='colspan'||key==='rowspan')&&/^(?:[1-9]|1\d|20)$/.test(value)){}
  else return false;
  remaining=remaining.slice(m[0].length);
 }
 return tag!=='img'||seen.has('src');
}
export function editableNoteHtml(value:unknown):value is string{
 if(typeof value!=='string'||value.length>600000)return false;
 const stack:string[]=[];
 let cursor=0,count=0;
 while(cursor<value.length){
  if(++count>30000)return false;
  if(value[cursor]==='<'){
   const end=value.indexOf('>',cursor);
   if(end<0)return false;
   const match=/^<(\/?)([a-z][a-z0-9]*)([^<>]*)>$/.exec(value.slice(cursor,end+1));
   if(!match)return false;
   const closing=match[1]==='/',tag=match[2]!,raw=match[3]!;
   if(!tags.has(tag))return false;
   if(closing){if(raw.trim()||voidTags.has(tag)||stack.pop()!==tag)return false;}
   else{
    const selfClosing=/\/\s*$/.test(raw);
    if(selfClosing&&!voidTags.has(tag))return false;
    if(!attributes(tag,selfClosing?raw.replace(/\/\s*$/,''):raw))return false;
    if(!voidTags.has(tag)){if(stack.length>=32)return false;stack.push(tag);}
   }
   cursor=end+1;
  }else{
   const next=value.indexOf('<',cursor),end=next===-1?value.length:next;
   const text=value.slice(cursor,end);
   if(Array.from(text).some(c=>{const code=c.charCodeAt(0);return code===127||(code<32&&code!==9&&code!==10&&code!==13);}))return false;
   cursor=end;
  }
 }
 return stack.length===0;
}
