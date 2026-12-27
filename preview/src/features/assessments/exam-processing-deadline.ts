export class ExamStageTimeout extends Error{
 readonly stage:string;
 constructor(stage:string,milliseconds:number){super(stage+' timed out after '+Math.round(milliseconds/1000)+' seconds');this.name='ExamStageTimeout';this.stage=stage;}
}
/** A stalled renderer, decoder or AI request must never hold the upload indefinitely.
 * The child signal cancels cooperative work; the race also covers promises that ignore it.
 */
export async function examStage<T>(stage:string,milliseconds:number,parent:AbortSignal,run:(signal:AbortSignal)=>Promise<T>,disposeLate?:(value:T)=>void):Promise<T>{
 if(parent.aborted)throw Error('Cancelled.');
 const control=new AbortController();
 let abandoned=false;
 let rejectStop:(reason:Error)=>void=()=>{};
 const stopped=new Promise<never>((_,reject)=>{rejectStop=reject;});
 const stop=(reason:Error)=>{abandoned=true;rejectStop(reason);control.abort();};
 const cancel=()=>stop(Error('Cancelled.'));
 parent.addEventListener('abort',cancel,{once:true});
 const timer=setTimeout(()=>stop(new ExamStageTimeout(stage,milliseconds)),milliseconds);
 try{
  const work=Promise.resolve().then(()=>{if(control.signal.aborted)throw Error('Cancelled.');return run(control.signal);}).then(value=>{if(abandoned&&disposeLate)disposeLate(value);return value;});
  return await Promise.race([work,stopped]);
 }finally{clearTimeout(timer);parent.removeEventListener('abort',cancel);}
}
