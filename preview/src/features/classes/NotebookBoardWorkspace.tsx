import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {NotebookNote,NoteSave} from './Notes';
import type {BoardAddition} from '../flashcards/legacy-board';
import {NotebookDrawingSurface} from './NotebookDrawingSurface';
import {NotebookQuestionCrop,type NotebookMathsHandoff} from './NotebookOutput';
import {NotebookLegacyBlocks} from './NotebookLegacyBlocks';
import {lookupNotebookBlocks} from './notebook-blocks';
import {canEditNotebookDrawing,noteBoardSize} from './note-board';
import {readNotebookImage} from './NotebookDocument';

export function NotebookBoardWorkspace({note,rawNote,subjectId,snapshot,apply,busy,source,print,onPendingChange,mathsHandoff,status,sidebar}:{
 note:NotebookNote;rawNote:unknown;subjectId:string;snapshot:LegacyStudySnapshot|undefined;apply:NoteSave|undefined;busy:boolean;source:RefObject<HTMLDivElement|null>;
 print:()=>void;onPendingChange:(pending:boolean)=>void;mathsHandoff:NotebookMathsHandoff|undefined;status:(message:string)=>void;sidebar:HTMLElement|null;
}){
 const [blockPending,setBlockPending]=useState(false),[drawingPending,setDrawingPending]=useState(false),[asking,setAsking]=useState(false),[reading,setReading]=useState(false);
 const imageInput=useRef<HTMLInputElement>(null);
 const maths=note.type==='maths',size=noteBoardSize(note.board),blocks=lookupNotebookBlocks(snapshot,subjectId,note.id);
 const editable=Boolean(apply)&&(!note.canvasPending||isRecord(rawNote)&&canEditNotebookDrawing(rawNote));
 const count=isRecord(note.board)&&Array.isArray(note.board.shapes)?note.board.shapes.length:0;
 const pending=blockPending||drawingPending||reading||asking;
 const identity={subjectId,id:note.id,expectedBoard:note.board,expectedBlocks:blocks?.raw};
 useEffect(()=>{onPendingChange(pending);return ()=>onPendingChange(false);},[onPendingChange,pending]);
 async function addImages(files:readonly File[]){
  if(!apply||!size||!editable||!files.length||reading)return;
  if(files.length>8){status('Choose up to eight images at a time.');return;}
  setReading(true);
  try{
   const additions:BoardAddition[]=[];
   for(const [index,file] of files.entries()){
    const {src,width,height}=await readNotebookImage(file,1_000_000);
    const scale=Math.min(1,Math.min(760,size.width*.42)/width,Math.min(560,size.height*.42)/height);
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale)),offset=index*18;
    const x=Math.min(size.width-w,Math.round((size.width-w)/2)+offset),y=Math.min(size.height-h,Math.round((size.height-h)/2)+offset);
    additions.push({id:crypto.randomUUID(),t:'image',src,w,h,x,y});
   }
   if(!await apply({...identity,kind:'append-board',expectedCount:count,additions}))status('The images could not be saved to this drawing.');
  }catch(error){status(error instanceof Error?error.message:'Could not open this image.');}
  finally{setReading(false);}
 }
 return <>
  <div className="notes-toolbar" role="toolbar" aria-label={maths?'Maths workspace tools':'Whiteboard tools'}>
   <span className="small">{maths?'Squared paper · Draw graphs and workings, add shapes and labels, or select part of your screen to ask the Maths Helper.':'Use the canvas tools to draw, add text, shapes and diagrams. Scroll or use the zoom controls to navigate.'}</span>
   <div className="notes-tool-group">
    {maths&&<><label className="small" htmlFor="notebook-math-grid-size">Grid</label><NativeSelect unstyled id="notebook-math-grid-size" aria-label="Maths grid size" disabled={!apply||pending||busy} value={note.gridSize===18||note.gridSize===40?note.gridSize:28} onChange={event=>{
     const gridSize=Number(event.currentTarget.value);if(gridSize===18||gridSize===28||gridSize===40)void apply?.({kind:'maths-grid',subjectId,id:note.id,gridSize,expectedGridSize:note.gridSize});
    }}><option value="18">Fine</option><option value="28">Normal</option><option value="40">Wide</option></NativeSelect></>}
    <NativeButton unstyled type="button" disabled={!editable||pending||busy} onClick={()=>imageInput.current?.click()}>＋ Image</NativeButton><NativeInput unstyled ref={imageInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden onChange={event=>{const files=Array.from(event.currentTarget.files??[]);event.currentTarget.value='';void addImages(files);}}/>
   </div>
  </div>
  <div className={'notes-editor-scroll '+(maths?'math-scroll':'whiteboard-scroll')}>
   <div className="notes-canvas-host" aria-label={maths?'Maths notes canvas':'Whiteboard canvas'}>
    {size&&<NotebookDrawingSurface board={note.board} size={size} grid={maths?note.gridSize:0} blocks={blocks} source={source} editable={editable} busy={busy}
     revise={actions=>apply?.({...identity,kind:'revise-board',actions})??Promise.resolve(false)}
     restore={shapes=>apply?.({...identity,kind:'restore-board',shapes})??Promise.resolve(false)}
     ask={maths?()=>setAsking(true):undefined} onTextPending={setDrawingPending} status={status} blocked={blockPending||reading||asking}/>}
    {!size&&<p className="notes-workspace-unsupported">This drawing could not be opened safely. Its original content is preserved.</p>}
   </div>
  </div>
  {sidebar&&createPortal(<details className="notes-canvas-extras">
   <summary>Drawing options</summary>
   <div className="notes-board-tools-extra">
    <NativeButton unstyled type="button" className="notes-workspace-close" disabled={pending||!size} onClick={print}>Print</NativeButton>
    {note.canvasPending&&!editable&&<NativeButton unstyled type="button" className="notes-workspace-close" disabled={!apply||pending||busy} onClick={()=>{if(window.confirm('Recover compatible older ink and text boxes while retaining their original source?'))void apply?.({kind:'recover-canvas',subjectId,id:note.id,expectedBoard:note.board,expectedUpdatedAt:note.updatedAt,confirmed:true});}}>Recover legacy drawing</NativeButton>}
   </div>
   {blocks&&<NotebookLegacyBlocks review={blocks} subjectId={subjectId} noteId={note.id} noteType={note.type} board={note.board} allowAdd={editable&&size?.width===2200&&[1450,1600].includes(size.height)} save={apply} onPendingChange={setBlockPending}/>}
  </details>,sidebar)}
  {asking&&<NotebookQuestionCrop source={source} hasDrawing={Boolean(size)&&!note.canvasPending} subjectId={subjectId} noteId={note.id} handoff={blockPending||drawingPending||reading||busy?undefined:mathsHandoff} close={()=>setAsking(false)}/>}
 </>;
}
