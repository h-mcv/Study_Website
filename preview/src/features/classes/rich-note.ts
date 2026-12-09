import { legacyRasterUrl } from '../flashcards/legacy-raster.ts';

/** Accept a bounded legacy-compatible HTML dialect without rewriting saved notes.
 * No remote embeds, event handlers, arbitrary CSS or executable URLs. Math fields are inertly converted before rendering.
 */
const tags=new Set(['p','div','span','b','strong','i','em','u','s','strike','sub','sup','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','br','hr','font','table','tbody','thead','tfoot','tr','td','th','img','a','math-field']);
const voidTags=new Set(['br','hr','img']);
const fonts=new Set(['aptos','arial','calibri','georgia','times new roman','verdana']);
const align=/^(left|right|center|justify)$/;
const color=/^#[0-9a-f]{6}$/i;
export function escapeNoteAttribute(value:string){return value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
export function decodeNoteAttribute(value:string){return value.replace(/&(amp|quot|lt|gt|#39|apos);/g,(_,name:string)=>({'amp':'&','quot':'"','lt':'<','gt':'>','#39':"'",'apos':"'"}[name]??''));}
export function validNoteEquation(value:unknown):value is string{
 return typeof value==='string'&&value.trim().length>0&&value.length<=2000&&!Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
}
export function noteEquationHtml(value:string){
 return validNoteEquation(value)?'<math-field virtual-keyboard-mode="manual" value="'+escapeNoteAttribute(value)+'"></math-field>':null;
}
export function safeNoteLink(value:unknown):value is string{
 if(typeof value!=='string'||value.length>2048||!/^https?:\/\//i.test(value)||/[\s\\<>"'`]/.test(value)||Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127))return false;
 try{const parsed=new URL(value);return ['http:','https:'].includes(parsed.protocol)&&!!parsed.hostname&&!parsed.username&&!parsed.password;}catch{return false;}
}
export function noteLinkHtml(url:string,label:string){
 if(!safeNoteLink(url)||!label.trim()||label.length>300)return null;
 return '<a href="'+escapeNoteAttribute(url)+'" target="_blank" rel="noopener noreferrer">'+escapeNoteAttribute(label)+'</a>';
}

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
  if(property==='font-weight'&&/^(normal|bold|[1-9]00)$/.test(v))continue;
  if(property==='font-style'&&/^(normal|italic)$/.test(v))continue;
  if(property==='text-decoration'&&/^(none|underline|line-through)$/.test(v))continue;
  return false;
 }
 return seen.size>0;
}
function safeEquationStyle(value:string){
 return value.split(';').filter(part=>part.trim()).every(part=>/^\s*(?:padding:\s*3px 6px|border:\s*1px solid #cfd5e5|display:\s*inline-block|min-width:\s*120px|border-radius:\s*6px|background:\s*#fff)\s*$/i.test(part));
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
  if(tag==='math-field'&&((key==='virtual-keyboard-mode'&&value==='manual')||(key==='value'&&validNoteEquation(decodeNoteAttribute(value)))||(key==='style'&&safeEquationStyle(value)))){}
  else if(tag==='math-field')return false;
  else if(tag==='a'&&((key==='href'&&safeNoteLink(decodeNoteAttribute(value)))||(key==='target'&&value==='_blank')||(key==='rel'&&value==='noopener noreferrer'))){}
  else if(key==='style'&&safeStyle(value)){}
  else if(key==='align'&&['p','div','h1','h2','h3','h4','h5','h6','td','th'].includes(tag)&&align.test(value)){}
  else if(tag==='font'&&((key==='face'&&fonts.has(value.toLowerCase()))||(key==='size'&&/^[1-7]$/.test(value))||(key==='color'&&color.test(value)))){}
  else if(tag==='img'&&((key==='src'&&legacyRasterUrl(value)!==null)||(key==='alt'&&value.length<=250)||(key==='loading'&&value==='lazy')||((key==='width'||key==='height')&&/^[1-9][0-9]{0,3}$/.test(value)&&Number(value)<=3000))) {}
  else if((tag==='td'||tag==='th')&&(key==='colspan'||key==='rowspan')&&/^(?:[1-9]|1\d|20)$/.test(value)){}
  else return false;
  remaining=remaining.slice(m[0].length);
 }
 return tag==='img'?seen.has('src'):tag==='math-field'?seen.has('value'):tag==='a'?seen.has('href')&&seen.has('rel'):true;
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
   const match=/^<(\/?)([a-z][a-z0-9-]*)([^<>]*)>$/.exec(value.slice(cursor,end+1));
   if(!match)return false;
   const closing=match[1]==='/',tag=match[2]!,raw=match[3]!;
   if(!tags.has(tag)||stack.at(-1)==='math-field'&&!(closing&&tag==='math-field'))return false;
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
   if(stack.at(-1)==='math-field'&&text.length)return false;
   if(Array.from(text).some(c=>{const code=c.charCodeAt(0);return code===127||(code<32&&code!==9&&code!==10&&code!==13);}))return false;
   cursor=end;
  }
 }
 return stack.length===0;
}
