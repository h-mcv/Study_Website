import {useEffect,useRef,useState} from 'react';
import {LegacyBoardPreview} from '../flashcards/LegacyBoardPreview';
import {RichNoteView} from './RichNoteEditor';
import {type LegacyBlockReview} from './notebook-blocks';
import './notebook-output.css';

/** Drawings and original rich blocks are separate stored layers. The same
 * geometry is used in saved preview and shape editing; no raster flattening. */
export function NotebookCanvasLayers({board,size,grid=0,blocks}:{board:unknown;size:{width:number;height:number};grid?:number;blocks?:LegacyBlockReview|null|undefined}){
 const ref=useRef<HTMLDivElement>(null),[width,setWidth]=useState(0);
 useEffect(()=>{
  const node=ref.current;if(!node)return;
  const measure=()=>setWidth(node.getBoundingClientRect().width);
  measure();const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;observer?.observe(node);
  return()=>observer?.disconnect();
 },[]);
 const scale=width/size.width;
 const visible=blocks&&!blocks.imported&&size.width===2200&&[1450,1600].includes(size.height)?blocks.blocks.filter(block=>block.editable):[];
 return <div ref={ref} className="sl-notebook-layered-board"><LegacyBoardPreview board={board} size={size} grid={grid} notebookPaper/>
  {scale>0&&visible.length>0&&<div className="sl-notebook-rich-layer" style={{aspectRatio:size.width+'/'+size.height}} aria-hidden="true" inert>
   {visible.map(block=><div key={block.id} className="sl-notebook-rich-block" style={{left:block.x*scale,top:block.y*scale,width:block.width,height:block.height,transform:'scale('+scale+')',transformOrigin:'top left'}}><RichNoteView html={block.html}/></div>)}
  </div>}
 </div>;
}
