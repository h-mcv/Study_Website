import katex from 'katex';
import 'katex/dist/katex.min.css';
import { useEffect, useRef, useState } from 'react';
import { Button, TextInput, SelectField } from '../../ui/controls';
import { editableNoteHtml,noteEquationHtml,noteLinkHtml,validNoteEquation,safeNoteLink } from './rich-note';
import { legacyRasterUrl } from '../flashcards/legacy-raster';
import { equationKeys } from '../assistant/maths-helper-model';

const tools=[
 ['Bold','bold',''],['Italic','italic',''],['Underline','underline',''],['Strikethrough','strikeThrough',''],
 ['Paragraph','formatBlock','p'],['Heading 1','formatBlock','h1'],['Heading 2','formatBlock','h2'],['Heading 3','formatBlock','h3'],['Quote','formatBlock','blockquote'],['Code block','formatBlock','pre'],
 ['Bullets','insertUnorderedList',''],['Numbered list','insertOrderedList',''],['Decrease indent','outdent',''],['Increase indent','indent',''],['Subscript','subscript',''],['Superscript','superscript',''],
 ['Align left','justifyLeft',''],['Centre','justifyCenter',''],['Align right','justifyRight',''],['Justify','justifyFull',''],
 ['Horizontal line','insertHorizontalRule',''],['Clear formatting','removeFormat',''],['Undo','undo',''],['Redo','redo','']
] as const;
function renderEquation(node:HTMLElement,latex:string){
 node.textContent='';
 try{katex.render(latex,node,{throwOnError:true,trust:false,maxExpand:200,maxSize:10,strict:'ignore'});}
 catch{node.textContent=latex;}
}
export function equationSpan(latex:string,original?:string){
 const node=document.createElement('span');node.dataset.noteEquation=latex;if(original)node.dataset.noteOriginal=original;node.contentEditable='false';node.setAttribute('aria-label','Equation: '+latex);node.style.display='inline-block';node.style.margin='0 4px';renderEquation(node,latex);return node;
}
export function mountNote(node:HTMLElement,html:string){
 const template=document.createElement('template');template.innerHTML=html;
 // Template content is inert; never connect a saved custom element to the live DOM.
 for(const field of template.content.querySelectorAll('math-field'))field.replaceWith(equationSpan(field.getAttribute('value')??'',field.outerHTML));
 node.replaceChildren(template.content);
}
export function storedNote(node:HTMLElement){
 const clone=node.cloneNode(true) as HTMLElement;
 for(const placeholder of clone.querySelectorAll<HTMLElement>('[data-note-equation]')){
  const latex=placeholder.dataset.noteEquation??'',markup=placeholder.dataset.noteOriginal??noteEquationHtml(latex);
  if(!markup||!editableNoteHtml(markup))return null;
  const template=document.createElement('template');template.innerHTML=markup;
  placeholder.replaceWith(template.content);
 }
 return clone.innerHTML;
}
export function RichNoteView({html}:{html:string}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(ref.current&&editableNoteHtml(html))mountNote(ref.current,html||'<p>Empty document</p>');},[html]);
 if(!editableNoteHtml(html))return null;
 return <div ref={ref} className="sl-note-paper" style={{overflowWrap:'anywhere'}}/>;
}
export function RichNoteEditor({initial,change,disabled=false,label='Rich document'}:{initial:string;change:(html:string)=>void;disabled?:boolean;label?:string}){
 const ref=useRef<HTMLDivElement>(null),range=useRef<Range|null>(null);
 const [warning,setWarning]=useState('');
 const [font,setFont]=useState('Arial'),[fontSize,setFontSize]=useState('3');
 const [ink,setInk]=useState('#202235'),[highlight,setHighlight]=useState('#fff2a8');
 const [imageMessage,setImageMessage]=useState('');
 const [equation,setEquation]=useState('x^2'),[equations,setEquations]=useState<string[]>([]),[equationIndex,setEquationIndex]=useState(''),[linkUrl,setLinkUrl]=useState(''),[linkText,setLinkText]=useState('');
 const imageVersion=useRef(0),disabledRef=useRef(disabled);
 const equationPreview=useRef<HTMLSpanElement>(null),equationSelection=useRef({start:0,end:0});
 const [showKeys,setShowKeys]=useState(false),[images,setImages]=useState<string[]>([]),[imageIndex,setImageIndex]=useState(''),[imageWidth,setImageWidth]=useState('320'),[imageAlt,setImageAlt]=useState(''),[tableRows,setTableRows]=useState('2'),[tableColumns,setTableColumns]=useState('2');
 useEffect(()=>{if(equationPreview.current)renderEquation(equationPreview.current,equation);},[equation]);
 function imageList(node:HTMLElement){return Array.from(node.querySelectorAll('img')).filter(img=>!img.closest('[data-note-equation]')).map((img,i)=>img.getAttribute('alt')||'Image '+(i+1));}
 function inlineImage(index:string){return index===''?undefined:Array.from(ref.current?.querySelectorAll('img')??[]).filter(img=>!img.closest('[data-note-equation]'))[Number(index)];}
 function selectImage(index:string){setImageIndex(index);const img=inlineImage(index);if(img){setImageAlt(img.getAttribute('alt')??'');setImageWidth(String(Number(img.getAttribute('width'))||Math.min(600,img.naturalWidth||320)));}}
 function editImage(remove=false){const img=inlineImage(imageIndex);if(!img||disabled)return;if(remove)img.remove();else{const width=Number(imageWidth);if(!Number.isInteger(width)||width<20||width>3000||imageAlt.length>250)return;img.setAttribute('width',String(width));img.removeAttribute('height');img.setAttribute('alt',imageAlt);img.setAttribute('style','max-width:100%;height:auto');}read();setImageIndex('');}
 function addEquationKey(value:string){if(disabled)return;const {start,end}=equationSelection.current;const next=equation.slice(0,start)+value+equation.slice(end);if(next.length>2000)return;equationSelection.current={start:start+value.length,end:start+value.length};setEquation(next);}
 useEffect(()=>{disabledRef.current=disabled;},[disabled]);
 useEffect(()=>()=>{imageVersion.current++;},[]);
 useEffect(()=>{const node=ref.current;if(node&&editableNoteHtml(initial)){mountNote(node,initial);setEquations(Array.from(node.querySelectorAll<HTMLElement>('[data-note-equation]'),el=>el.dataset.noteEquation??''));setImages(imageList(node));range.current=null;}},[initial]);
 function capture(){
  const selection=window.getSelection();
  if(selection&&selection.rangeCount&&ref.current?.contains(selection.anchorNode)&&ref.current.contains(selection.focusNode))range.current=selection.getRangeAt(0).cloneRange();
 }
 useEffect(()=>{document.addEventListener('selectionchange',capture);return ()=>document.removeEventListener('selectionchange',capture);},[]);
 function read(){
  const node=ref.current;
  const html=node?storedNote(node)??'<unsupported>':'';
  if(node){setEquations(Array.from(node.querySelectorAll<HTMLElement>('[data-note-equation]'),el=>el.dataset.noteEquation??''));setImages(imageList(node));}
  setWarning(editableNoteHtml(html)?'':'This formatting cannot be saved safely. Undo the change or use the original editor.');
  change(html);capture();
 }
 function format(command:string,value:string){
  const node=ref.current;if(!node||disabled)return;
  capture();node.focus();const selection=window.getSelection();
  if(selection&&range.current&&node.contains(range.current.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(range.current);}
  document.execCommand('styleWithCSS',false,'false');
  document.execCommand(command,false,value||undefined);
  read();
 }
 function insert(html:string){if(editableNoteHtml(html))format('insertHTML',html);}
 function insertEquation(){
  const node=ref.current;if(!node||disabled||!validNoteEquation(equation))return;
  capture();node.focus();const selection=window.getSelection();
  if(!selection)return;
  const chosen=range.current&&node.contains(range.current.commonAncestorContainer)?range.current:document.createRange();
  if(chosen!==range.current){chosen.selectNodeContents(node);chosen.collapse(false);}
  chosen.deleteContents();const span=equationSpan(equation);const space=document.createTextNode(' ');chosen.insertNode(space);chosen.insertNode(span);chosen.setStartAfter(space);chosen.collapse(true);selection.removeAllRanges();selection.addRange(chosen);read();setEquationIndex('');
 }
 function replaceEquation(remove=false){
  const node=ref.current;if(!node||disabled||equationIndex===''||!remove&&!validNoteEquation(equation))return;
  const target=node.querySelectorAll<HTMLElement>('[data-note-equation]')[Number(equationIndex)];
  if(!target)return;
  if(remove)target.remove();else target.replaceWith(equationSpan(equation));
  read();setEquationIndex('');
 }
 async function addImage(file:File){
  const version=++imageVersion.current;
  setImageMessage('');
  if(file.size>400000){setImageMessage('Choose an image up to 400 KB.');return;}
  const reader=new FileReader();
  const raw=await new Promise<unknown>(resolve=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file);});
  if(version!==imageVersion.current||disabledRef.current)return;
  const url=legacyRasterUrl(raw);
  if(!url){setImageMessage('Choose a valid PNG, JPEG, GIF or WebP image.');return;}
  const image=new Image();image.src=url;
  try{await image.decode();}catch{if(version===imageVersion.current)setImageMessage('The image could not be decoded.');return;}
  if(version!==imageVersion.current||disabledRef.current||!ref.current)return;
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>12000000){setImageMessage('Choose an image with smaller dimensions.');return;}
  const html='<img src="'+url+'" alt="Pasted image" style="max-width:100%;height:auto">';
  if(ref.current.innerHTML.length+html.length>600000){setImageMessage('The document has reached its size limit.');return;}
  insert(html);
 }
 return <div className="sl-stack">
  <div className="sl-row" role="group" aria-label="Document formatting">{tools.map(([name,command,value])=><Button key={name} type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format(command,value)}>{name}</Button>)}</div>
  <div className="sl-row">
   <SelectField label="Font" value={font} options={['Aptos','Arial','Calibri','Georgia','Times New Roman','Verdana'].map(id=>({id,label:id}))} onChange={v=>{setFont(v);format('fontName',v);}} disabled={disabled}/>
   <SelectField label="Font size" value={fontSize} options={['10','12','14','18','24','36'].map((label,i)=>({id:String(i+2),label}))} onChange={v=>{setFontSize(v);format('fontSize',v);}} disabled={disabled}/>
   <TextInput label="Text colour" type="color" value={ink} onChange={e=>setInk(e.target.value)} disabled={disabled}/>
   <Button type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format('foreColor',ink)}>Apply text colour</Button>
   <TextInput label="Highlight colour" type="color" value={highlight} onChange={e=>setHighlight(e.target.value)} disabled={disabled}/>
   <Button type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>format('hiliteColor',highlight)}>Apply highlight</Button>
   <Button type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert('<table><tbody><tr><td> </td><td> </td></tr><tr><td> </td><td> </td></tr></tbody></table><p><br></p>')}>Insert table</Button>
   <Button type="button" size="sm" variant="outline" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert('<ul><li>☐ </li><li>☐ </li></ul><p><br></p>')}>Insert checklist</Button>
   <TextInput label="Insert image" type="file" accept="image/png,image/jpeg,image/gif,image/webp" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void addImage(file);}}/>
  </div>
  <details className="sl-card"><summary>Equations and links</summary><div className="sl-stack">
   <SelectField label="Existing equation" value={equationIndex} options={[{id:'',label:'New equation'},...equations.map((value,i)=>({id:String(i),label:(i+1)+'. '+value.slice(0,100)}))]} onChange={v=>{setEquationIndex(v);if(v!==''){const value=equations[Number(v)]??'';setEquation(value);equationSelection.current={start:value.length,end:value.length};}}} disabled={disabled}/>
   <TextInput label="Equation (LaTeX)" value={equation} maxLength={2000} onChange={ev=>{setEquation(ev.target.value);equationSelection.current={start:ev.target.selectionStart??ev.target.value.length,end:ev.target.selectionEnd??ev.target.value.length};}} onSelect={ev=>{equationSelection.current={start:ev.currentTarget.selectionStart??equation.length,end:ev.currentTarget.selectionEnd??equation.length};}} disabled={disabled}/>
   <div className="sl-card" aria-label="Equation preview"><span ref={equationPreview}/></div>
   <Button type="button" size="sm" variant="outline" aria-expanded={showKeys} onClick={()=>setShowKeys(value=>!value)}>{showKeys?'Hide maths keypad':'Show maths keypad'}</Button>
   {showKeys&&<div className="sl-row" role="group" aria-label="Maths equation keypad">{equationKeys.map(([name,value])=><Button type="button" size="sm" key={name} variant="outline" disabled={disabled} onMouseDown={event=>event.preventDefault()} onClick={()=>addEquationKey(value)}>{name}</Button>)}</div>}
   <div className="sl-row"><Button type="button" size="sm" disabled={disabled||!validNoteEquation(equation)} onClick={insertEquation}>Insert equation</Button><Button type="button" size="sm" variant="outline" disabled={disabled||equationIndex===''||!validNoteEquation(equation)} onClick={()=>replaceEquation()}>Update equation</Button><Button type="button" size="sm" variant="danger" disabled={disabled||equationIndex===''} onClick={()=>replaceEquation(true)}>Remove equation</Button></div>
   <TextInput label="Link URL" value={linkUrl} maxLength={2048} onChange={ev=>setLinkUrl(ev.target.value)} disabled={disabled}/>
   <TextInput label="Link text" value={linkText} maxLength={300} onChange={ev=>setLinkText(ev.target.value)} disabled={disabled}/>
   <Button type="button" size="sm" variant="outline" disabled={disabled||!safeNoteLink(linkUrl)||!linkText.trim()} onClick={()=>{const markup=noteLinkHtml(linkUrl,linkText);if(markup){insert(markup);setLinkUrl('');setLinkText('');}}}>Insert link</Button>
  </div></details>
  <details className="sl-card"><summary>Tables and image layout</summary><div className="sl-stack"><div className="sl-row"><TextInput label="Table rows" type="number" min={1} max={20} value={tableRows} onChange={ev=>setTableRows(ev.target.value)} disabled={disabled}/><TextInput label="Table columns" type="number" min={1} max={12} value={tableColumns} onChange={ev=>setTableColumns(ev.target.value)} disabled={disabled}/><Button type="button" size="sm" variant="outline" disabled={disabled||!Number.isInteger(Number(tableRows))||Number(tableRows)<1||Number(tableRows)>20||!Number.isInteger(Number(tableColumns))||Number(tableColumns)<1||Number(tableColumns)>12} onClick={()=>insert('<table><tbody>'+('<tr>'+'<td> </td>'.repeat(Number(tableColumns))+'</tr>').repeat(Number(tableRows))+'</tbody></table><p><br></p>')}>Insert custom table</Button></div>
   <SelectField label="Existing image" value={imageIndex} options={[{id:'',label:'Choose an image'},...images.map((value,i)=>({id:String(i),label:(i+1)+'. '+value.slice(0,100)}))]} onChange={selectImage} disabled={disabled}/>
   {imageIndex!==''&&<><TextInput label="Image width (pixels)" type="number" min={20} max={3000} value={imageWidth} onChange={ev=>setImageWidth(ev.target.value)} disabled={disabled}/><TextInput label="Image description" value={imageAlt} maxLength={250} onChange={ev=>setImageAlt(ev.target.value)} disabled={disabled}/><div className="sl-row"><Button type="button" size="sm" variant="outline" disabled={disabled||!Number.isInteger(Number(imageWidth))||Number(imageWidth)<20||Number(imageWidth)>3000} onClick={()=>editImage()}>Apply image layout</Button><Button type="button" size="sm" variant="danger" disabled={disabled} onClick={()=>editImage(true)}>Remove selected image</Button></div></>}
  </div></details>
  {imageMessage&&<p role="status">{imageMessage}</p>}
  <div ref={ref} className="sl-note-paper" contentEditable={!disabled} role="textbox" aria-label={label} aria-multiline="true" aria-disabled={disabled}
   style={{minHeight:200,overflowWrap:'anywhere',whiteSpace:'pre-wrap',border:'1px solid var(--sl-border)',borderRadius:8,padding:12}}
   onInput={read} onKeyUp={capture} onMouseUp={capture} onSelect={capture}
   onPaste={e=>{e.preventDefault();if(!disabled){const image=Array.from(e.clipboardData.files).find(file=>file.type.startsWith('image/'));if(image){capture();void addImage(image);}else{const html=e.clipboardData.getData('text/html');if(html&&editableNoteHtml(html)&&!html.includes('<math-field')&&(storedNote(ref.current!)?.length??600000)+html.length<=600000)insert(html);else{document.execCommand('insertText',false,e.clipboardData.getData('text/plain').slice(0,100000));read();}}}}}
   onDrop={e=>e.preventDefault()} onClick={e=>{if((e.target as Element).closest('a'))e.preventDefault();}}/>
  {warning&&<p role="alert">{warning}</p>}
  <p className="sl-help">Format text, add equations, links, tables, checklists and inline raster images. Pasting supports text, validated formatting and images; unsupported markup is never saved.</p>
 </div>;
}
