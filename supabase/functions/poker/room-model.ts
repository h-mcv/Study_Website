import {newHand,play,expire,publicHand,legal,type Action,type Hand} from './engine.ts';

export type Player={id:string;name:string;stack:number};
export type Visibility='public'|'private';
export const STARTING_CHIPS=1000;
export type RoomState={host:string;players:Player[];hand:Hand|null;balances?:Record<string,number>};
export type Room={id:string;code:string;revision:number;members:string[];state:RoomState;updated_at:string;visibility:Visibility;permanent?:boolean;created_by?:string|null};
export type RoomRequest={op:string;revision?:unknown;action?:unknown;amount?:unknown};
type Transition={changed:boolean;state:RoomState;members:string[];left?:boolean;remove?:boolean;error?:string};
const actions=new Set(['fold','check','call','raise','all-in']);
const playing=(s:RoomState)=>!!s.hand&&s.hand.street!=='showdown';
export function roomView(r:Room,uid:string){
 if(!r.members.includes(uid))throw Error('Not a room member');
 return {id:r.id,code:r.code,revision:r.revision,serverNow:Date.now(),visibility:r.visibility,permanent:!!r.permanent,host:r.state.host,players:r.state.players.map(p=>{
  const seat=r.state.hand?.seats.find(s=>s.id===p.id);return {...p,stack:seat&&r.state.hand?.street!=='showdown'?seat.stack:p.stack};
 }),hand:r.state.hand?publicHand(r.state.hand,uid):null,me:uid};
}
function syncStacks(state:RoomState){
 if(state.hand?.street!=='showdown')return;
 state.players=state.players.map(p=>{const seat=state.hand!.seats.find(s=>s.id===p.id);return seat?{...p,stack:seat.stack}:p;});
 // The ledger is settled once per completed hand, including players who left
 // after committing chips. It never trusts a client-reported balance.
 if(state.balances)for(const seat of state.hand.seats)state.balances[seat.id]=seat.stack;
}
function skipDeparted(state:RoomState,members:string[],now:number){
 const wasPlaying=playing(state);
 while(state.hand&&state.hand.street!=='showdown'){
  const id=state.hand.seats[state.hand.turn]?.id;
  if(!id||members.includes(id))break;
  // A departed player's live seat folds when its turn arrives. An all-in
  // seat has no turn and remains eligible for its committed pot.
  state.hand=play(state.hand,id,'fold',0,now);
 }
 if(wasPlaying&&!playing(state))syncStacks(state);
}
function nextDealer(state:RoomState,players:Player[]){
 const h=state.hand;if(!h)return -1;
 for(let n=1;n<=h.seats.length;n++){
  const id=h.seats[(h.dealer+n)%h.seats.length]!.id;
  const i=players.findIndex(p=>p.id===id&&p.stack>0);
  if(i>=0)return i-1;
 }
 return -1;
}
/** Pure authoritative room transition. Persistence uses compare-and-swap on
 * revision, so racing joins, moves, host transfers and leaves cannot overwrite. */
export function transitionRoom(room:Room,uid:string,req:RoomRequest,alive:string[],now:number,accountName?:string):Transition{
 const state=structuredClone(room.state),members=[...room.members];
 const permanent=room.permanent===true;
 if(permanent&&!state.balances)throw Error('Missing permanent table ledger');
 const result:Transition={state,members,changed:false};
 const fail=(error:string)=>({...result,error});
 const member=members.includes(uid),op=req.op;
 if(!member&&op!=='join')return fail('Join this room first');
 if(!['join','get','start','act','leave','rebuy'].includes(op))return fail('Invalid operation');
 const online=new Set(alive);if(member||op==='join')online.add(uid);
 const remove=(id:string)=>{const index=members.indexOf(id);if(index>=0){members.splice(index,1);state.players=state.players.filter(p=>p.id!==id);result.changed=true;}};
 const transfer=()=>{
  if(members.length&&(!members.includes(state.host)||!online.has(state.host))){
   const host=members.find(id=>online.has(id))??members[0]!;
   if(state.host!==host){state.host=host;result.changed=true;}
  }
 };
 if(state.hand&&state.hand.street!=='showdown'){
  const expired=expire(state.hand,now);
  if(expired!==state.hand){state.hand=expired;result.changed=true;syncStacks(state);}
 }
 const before=state.hand;skipDeparted(state,members,now);if(before!==state.hand)result.changed=true;
 if(!playing(state)||permanent){
  // Permanent tables must be recoverable even if every player disconnected.
  // The heartbeat grace period has already elapsed for these stale seats.
  for(const id of [...members])if(id!==uid&&!online.has(id))remove(id);
  const prior=state.hand;skipDeparted(state,members,now);if(prior!==state.hand)result.changed=true;
 }
 if(op==='join'&&!members.includes(uid)){
  if(playing(state))return fail('This hand is in progress. Join between hands.');
  if(members.length>=6)return fail('This table is full');
  const used=new Set([...state.players.map(p=>p.name),...(state.hand?.seats.map(p=>p.name)??[])]);
  let n=1;while(used.has('Player '+n))n++;
  const previous=state.hand?.seats.find(p=>p.id===uid);
  const ledger=state.balances;
  let stack=previous?.stack??STARTING_CHIPS;
  if(permanent&&ledger){
   if(!Object.hasOwn(ledger,uid))ledger[uid]=STARTING_CHIPS;
   stack=ledger[uid]!;
  }
  state.players.push({id:uid,name:accountName??(previous?.name&&!state.players.some(p=>p.name===previous.name)?previous.name:'Player '+n),stack});
  members.push(uid);result.changed=true;
 }
 if(op==='leave'){
  remove(uid);transfer();skipDeparted(state,members,now);
  if(permanent&&members.length===0){
   if(playing(state))throw Error('Empty table has unsettled hand');
   state.host='';state.hand=null;
  }
  return {...result,left:true,remove:!permanent&&members.length===0};
 }
 transfer();
 // The caller's verified profile name is supplied separately from the request.
 // IDs, not names, distinguish seats (including people with identical names).
 if((op==='get'||op==='join')&&accountName){
  const player=state.players.find(p=>p.id===uid);
  if(player&&player.name!==accountName){player.name=accountName;result.changed=true;}
  const seat=state.hand?.street!=='showdown'?state.hand?.seats.find(s=>s.id===uid):undefined;
  if(seat&&seat.name!==accountName){seat.name=accountName;result.changed=true;}
 }
 if(op==='get'||op==='join')return result;
 if(!members.includes(uid))return fail('Your seat expired. Rejoin the table.');
 if(req.revision!==room.revision||result.changed)return fail('Table updated. Try again.');
 if(op==='start'){
  if(state.host!==uid)return fail('Only the host can deal');
  if(playing(state))return fail('Finish the current hand first');
  const players=state.players;
  if(players.filter(p=>p.stack>0).length<2)return fail('At least two players with chips are needed.');
  state.hand=newHand(players,nextDealer(state,players),now);result.changed=true;syncStacks(state);return result;
 }
 if(op==='rebuy'){
  if(permanent)return fail('Permanent tables do not reset virtual chips.');
  if(playing(state))return fail('Wait until the hand finishes');
  const player=state.players.find(p=>p.id===uid);
  if(!player||player.stack!==0)return fail('Only players who are out of chips can reset their virtual stack.');
  player.stack=STARTING_CHIPS;
  // The completed hand stays unchanged; the next deal uses the lobby stack.
  result.changed=true;return result;
 }
 if(!state.hand||!actions.has(String(req.action)))return fail('Invalid action');
 if(!legal(state.hand,uid).fold)return fail('Not your turn');
 if(req.action==='raise'&&(typeof req.amount!=='number'||!Number.isSafeInteger(req.amount)))return fail('Invalid raise amount');
 try{state.hand=play(state.hand,uid,req.action as Action,typeof req.amount==='number'?req.amount:0,now);result.changed=true;syncStacks(state);skipDeparted(state,members,now);return result;}
 catch(e){return fail(e instanceof Error?e.message:'Illegal action');}
}
