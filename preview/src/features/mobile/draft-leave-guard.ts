/** In-memory navigation guard only. No draft content, owner credentials or
 * duplicate persistence. The shared editor remains responsible for saving and
 * the verified account writer remains responsible for receipts.
 */
export type MobileDraftState=Readonly<{dirty:boolean;saving:boolean}>;
export type DraftSaveToken=Readonly<{generation:number;attempt:number}>;

export function createMobileDraftGuard(owner?:string){
 let generation=0,attempt=0;
 let active:DraftSaveToken|null=null;
 let state:MobileDraftState={dirty:false,saving:false};
 let closed=false;
 const listeners=new Set<()=>void>();
 function publish(next:MobileDraftState){
  if(state.dirty===next.dirty&&state.saving===next.saving)return;
  state=next;
  for(const listener of listeners)listener();
 }
 return {
  owner,
  getSnapshot:()=>state,
  subscribe(listener:()=>void){
   if(closed)return ()=>{};
   listeners.add(listener);
   return ()=>{listeners.delete(listener);};
  },
  markEdited(){
   if(closed)return;
   generation++;
   publish({dirty:true,saving:!!active});
  },
  beginSave():DraftSaveToken|null{
   if(closed||active)return null;
   active=Object.freeze({generation,attempt:++attempt});
   publish({dirty:state.dirty,saving:true});
   return active;
  },
  /** saved must mean a verified cloud receipt or a confirmed existing offline
   * draft-store write. A submitted request or upload alone is not a receipt.
   */
  finishSave(token:DraftSaveToken,saved:boolean){
   if(closed||active!==token)return;
   active=null;
   publish({dirty:!(saved&&generation===token.generation)&&state.dirty,saving:false});
  },
  /** Only call after the editor has actually discarded its current fields,
   * and the user confirmed where necessary. A pending save cannot be discarded.
   */
  discard():boolean{
   if(closed||active)return false;
   generation++;
   publish({dirty:false,saving:false});
   return true;
  },
  canLeave(confirm:()=>boolean):boolean{
   if(closed)return true;
   if(active)return false;
   return !state.dirty||confirm();
  },
  close(){
   closed=true;active=null;generation++;
   state={dirty:false,saving:false};
   listeners.clear();
  }
 };
}
