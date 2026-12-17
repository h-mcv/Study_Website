export class ExamStageTimeout extends Error{
 readonly stage:string;
 readonly milliseconds:number;
 constructor(stage:string,milliseconds:number){super(stage+' timed out after '+Math.round(milliseconds/1000)+' seconds.');this.name='ExamStageTimeout';this.stage=stage;this.milliseconds=milliseconds;}
}
/** A stalled renderer, SDK or decoder must never hold the upload UI indefinitely.
 * The child signal cancels cooperative work; the race also handles non-cooperative promises.
 */
export async function examStage<T>(stage:string,milliseconds:number,parent:AbortSignal,run:(signal:AbortSignal)=>Promise<T>,disposeLate?:(value:T)=>void):Promise<T>{
 if(parent.aborted)throw Error('Cancelled.');
 const control=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;
 let abandoned=false;
 let rejectStop:(reason:Error)=>void=()=>{};
 const stopped=new Promise<never>((_,reject)=>{rejectStop=reject;});
 const stop=(reason:Error)=>{abandoned=true;rejectStop(reason);control.abort();};
 const cancel=()=>stop(Error('Cancelled.'));
 parent.addEventListener('abort',cancel,{once:true});
 timer=setTimeout(()=>stop(new ExamStageTimeout(stage,milliseconds)),milliseconds);
 try{
  if(parent.aborted)cancel();
  const work=Promise.resolve().then(()=>{if(control.signal.aborted)throw Error('Cancelled.');return run(control.signal);}).then(value=>{if(abandoned&&disposeLate)disposeLate(value);return value;});
  return await Promise.race([work,stopped]);
 }finally{clearTimeout(timer);parent.removeEventListener('abort',cancel);}
}
