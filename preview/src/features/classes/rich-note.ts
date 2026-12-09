/** A deliberately bounded HTML dialect shared by the rich editor and the
 * account command. Reject unsupported legacy markup instead of rewriting it.
 * This grammar allows no URLs, attributes, embedded objects or custom tags.
 */
const tags=new Set(['p','div','span','b','strong','i','em','u','s','strike','sub','sup','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','br','hr']);
const voidTags=new Set(['br','hr']);
export function editableNoteHtml(value:unknown):value is string{
 if(typeof value!=='string'||value.length>600000)return false;
 const stack:string[]=[];
 let cursor=0,count=0;
 while(cursor<value.length){
  if(++count>30000)return false;
  if(value[cursor]==='<'){
   const match=/^<(\/?)([a-z][a-z0-9]*)(\s*\/?)>/.exec(value.slice(cursor,cursor+50));
   if(!match)return false;
   const closing=match[1]==='/',tag=match[2]!,suffix=match[3]!.trim();
   if(!tags.has(tag))return false;
   if(closing){if(suffix||voidTags.has(tag)||stack.pop()!==tag)return false;}
   else if(!voidTags.has(tag)){if(suffix||stack.length>=32)return false;stack.push(tag);}
   cursor+=match[0].length;
  }else{
   const next=value.indexOf('<',cursor),end=next===-1?value.length:next;
   const text=value.slice(cursor,end);
   if(Array.from(text).some(c=>{const code=c.charCodeAt(0);return code===127||(code<32&&code!==9&&code!==10&&code!==13);}))return false;
   cursor=end;
  }
 }
 return stack.length===0;
}
