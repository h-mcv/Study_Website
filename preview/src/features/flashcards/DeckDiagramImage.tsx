import type {MouseEvent} from 'react';
import type {DeckDiagram} from './deck-diagram.ts';
export function DeckDiagramImage({diagram,active,showNumbers=false,onPick}:{diagram:DeckDiagram;active?:string|undefined;showNumbers?:boolean;onPick?:((x:number,y:number)=>void)|undefined}){
 function pick(e:MouseEvent<HTMLImageElement>){if(!onPick)return;const rect=e.currentTarget.getBoundingClientRect();if(!rect.width||!rect.height)return;onPick(Math.round(Math.min(100,Math.max(0,100*(e.clientX-rect.left)/rect.width))*10)/10,Math.round(Math.min(100,Math.max(0,100*(e.clientY-rect.top)/rect.height))*10)/10);}
 if(!diagram.imageDataUrl)return null;
 return <div style={{position:'relative',width:'fit-content',maxWidth:'100%',margin:'0 auto'}}>
  <img alt={active?'Diagram with the requested point marked by a question mark':'Diagram with labelled positions'} src={diagram.imageDataUrl} draggable={false} onClick={pick} style={{display:'block',maxWidth:'100%',width:'auto',height:'auto',cursor:onPick?'crosshair':'default'}}/>
  {diagram.points.map((p,i)=><span key={p.id} aria-hidden="true" style={{position:'absolute',left:p.x+'%',top:p.y+'%',transform:'translate(-50%,-50%)',pointerEvents:'none',border:'2px solid white',borderRadius:'50%',background:active===p.id?'#a21caf':'#2454c4',color:'white',fontWeight:600,minWidth:20,height:20,textAlign:'center',lineHeight:'16px',fontSize:12}}>{active===p.id?'?':showNumbers?i+1:'·'}</span>)}
 </div>;
}
