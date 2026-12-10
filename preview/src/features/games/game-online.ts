import {isRecord} from '../../data/legacy-snapshot.ts';
import {ultimateMove,ultimateWinner,startUltimate,type UltimateState} from './association-model.ts';
import {progressGameId,type ProgressGameId} from './game-progress.ts';

/** Integration-owned service must verify the live authenticated identity before
 * dispatch and receipt, scope all reads to the owner, and use server CAS/RPC
 * for writes. This UI never sends a client-computed score or board to persist. */
export interface LeaderboardOnlinePort{
 readonly ownerId:string;
 leaderboard(gameId:ProgressGameId,signal:AbortSignal):Promise<unknown>;
 setLeaderboardVisibility(input:{gameId:ProgressGameId;show:boolean;expectedRevision:string},signal:AbortSignal):Promise<unknown>;
 publishSavedScore(input:{gameId:ProgressGameId;expectedRevision:string},signal:AbortSignal):Promise<unknown>;
}
export interface UltimateOnlinePort{
 readonly ownerId:string;
 ultimateLobby(signal:AbortSignal):Promise<unknown>;
 searchPlayers(query:string,signal:AbortSignal):Promise<unknown>;
 sendChallenge(input:{playerId:string},signal:AbortSignal):Promise<unknown>;
 respondChallenge(input:{inviteId:string;accept:boolean},signal:AbortSignal):Promise<unknown>;
 ultimateMatch(id:string,signal:AbortSignal):Promise<unknown>;
 moveUltimate(input:UltimateMoveRequest,signal:AbortSignal):Promise<unknown>;
}
export type GameOnlinePort=LeaderboardOnlinePort&UltimateOnlinePort;
const identifier=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=2147483647;
const revision=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=120&&!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
function displayName(value:unknown){
 return typeof value==='string'&&value.trim().length>0&&value.length<=80&&!value.includes('@')&&!Array.from(value).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127)?value.trim():'Student';
}
function envelope(value:unknown,ownerId:string){
 if(!identifier(ownerId)||!isRecord(value)||value.ownerId!==ownerId)throw Error('The game account changed or the response is invalid.');
 return value;
}
export type LeaderboardEntry={id:string;name:string;score:number;mine:boolean};
export type GameLeaderboardData={entries:LeaderboardEntry[];visible:boolean;revision:string;ownRank:number|null;ownScore:number|null};
export function readLeaderboard(value:unknown,ownerId:string,gameId:ProgressGameId):GameLeaderboardData{
 const row=envelope(value,ownerId);
 if(!progressGameId(gameId)||row.gameId!==gameId||typeof row.visible!=='boolean'||!revision(row.revision)||!Array.isArray(row.entries)||row.entries.length>10)throw Error('Leaderboard data is invalid.');
 const entries:LeaderboardEntry[]=[],ids=new Set<string>();
 for(const item of row.entries){
  if(!isRecord(item)||!identifier(item.user_id)||ids.has(item.user_id)||!count(item.score)||item.score===0||entries.length&&entries.at(-1)!.score<item.score)throw Error('Leaderboard entries are invalid.');
  ids.add(item.user_id);entries.push({id:item.user_id,name:displayName(item.display_name),score:item.score,mine:item.user_id===ownerId});
 }
 const ownRank=row.ownRank??null,ownScore=row.ownScore??null;
 if(ownRank!==null&&(!count(ownRank)||ownRank===0)||ownScore!==null&&!count(ownScore)||!row.visible&&(ownRank!==null||ownScore!==null||entries.some(e=>e.mine)))throw Error('Leaderboard visibility is inconsistent.');
 return {entries,visible:row.visible,revision:row.revision,ownRank:ownRank as number|null,ownScore:ownScore as number|null};
}
export type OnlineInvite={id:string;direction:'incoming'|'outgoing';name:string};
export type OnlineMatch={id:string;opponent:string;myMark:'X'|'O';state:UltimateState;status:'active'|'x_won'|'o_won'|'draw';revision:string};
export type OnlineLobby={invites:OnlineInvite[];matches:OnlineMatch[]};
export type OnlinePlayer={id:string;name:string};
export type UltimateMoveRequest={matchId:string;expectedRevision:string;big:number;small:number};
function parseMatch(raw:unknown,ownerId:string):OnlineMatch{
 if(!isRecord(raw)||!identifier(raw.id)||raw.game_type!=='ultimate_ttt'||!identifier(raw.player_x)||!identifier(raw.player_o)||raw.player_x===raw.player_o||(raw.player_x!==ownerId&&raw.player_o!==ownerId)||!revision(raw.updated_at)||!Number.isFinite(Date.parse(raw.updated_at))||!['x','o'].includes(String(raw.turn))||!['active','x_won','o_won','draw'].includes(String(raw.status))||!isRecord(raw.board))throw Error('Match data is invalid or belongs to another account.');
 const mark=raw.player_x===ownerId?'X':'O',status=raw.status as OnlineMatch['status'];
 let state:UltimateState;
 if(Object.keys(raw.board).length===0){if(raw.turn!=='x'||status!=='active')throw Error('Empty match state is invalid.');state=startUltimate();}
 else{
  const {cells,nextBig}=raw.board;
  if(!Array.isArray(cells)||cells.length!==81||!cells.every(cell=>cell===null||cell==='x'||cell==='o')||nextBig!==null&&(!Number.isInteger(nextBig)||Number(nextBig)<0||Number(nextBig)>8))throw Error('Match board is invalid.');
  state={cells:cells.map(cell=>cell==='x'?'X':cell==='o'?'O':null),nextBig:nextBig as number|null,turn:raw.turn==='x'?'X':'O'};
  const x=state.cells.filter(v=>v==='X').length,o=state.cells.filter(v=>v==='O').length,result=ultimateWinner(state.cells);
  if(!(x===o&&state.turn==='X'||x===o+1&&state.turn==='O')||(result==='X'?'x_won':result==='O'?'o_won':result==='draw'?'draw':'active')!==status)throw Error('Match move count or status is inconsistent.');
 }
 return {id:raw.id,opponent:displayName(mark==='X'?raw.player_o_name:raw.player_x_name),myMark:mark,state,status,revision:raw.updated_at};
}
export function readUltimateLobby(value:unknown,ownerId:string):OnlineLobby{
 const row=envelope(value,ownerId);
 if(!Array.isArray(row.invites)||!Array.isArray(row.matches)||row.invites.length>100||row.matches.length>100)throw Error('Lobby data is invalid.');
 const invites:OnlineInvite[]=[],ids=new Set<string>();
 for(const invite of row.invites){
  if(!isRecord(invite)||!identifier(invite.id)||ids.has(invite.id)||invite.game_type!=='ultimate_ttt'||invite.status!=='pending'||!identifier(invite.invitee_id)||!identifier(invite.inviter_id)||invite.invitee_id===invite.inviter_id||(invite.inviter_id!==ownerId&&invite.invitee_id!==ownerId))throw Error('Challenge data is invalid or belongs to another account.');
  ids.add(invite.id);const incoming=invite.invitee_id===ownerId;invites.push({id:invite.id,direction:incoming?'incoming':'outgoing',name:incoming?displayName(invite.inviter_name):'Challenged player'});
 }
 const matches=row.matches.map(raw=>parseMatch(raw,ownerId));
 if(new Set(matches.map(match=>match.id)).size!==matches.length)throw Error('Duplicate matches.');
 return {invites,matches};
}
export function readUltimateMatch(value:unknown,ownerId:string,id:string):OnlineMatch{
 const match=parseMatch(envelope(value,ownerId).match,ownerId);
 if(match.id!==id)throw Error('The requested match changed.');
 return match;
}
export function readGamePlayers(value:unknown,ownerId:string):OnlinePlayer[]{
 const rows=envelope(value,ownerId).players;
 if(!Array.isArray(rows)||rows.length>30)throw Error('Player search is invalid.');
 const ids=new Set<string>();
 return rows.map(row=>{
  if(!isRecord(row)||!identifier(row.user_id)||row.user_id===ownerId||ids.has(row.user_id))throw Error('Player search contains invalid entries.');
  ids.add(row.user_id);return {id:row.user_id,name:displayName(row.name)};
 });
}
export function readOnlineReceipt(value:unknown,ownerId:string){
 if(envelope(value,ownerId).ok!==true)throw Error('The operation was not confirmed. Refresh before retrying.');
}
export function prepareUltimateMove(match:OnlineMatch,big:number,small:number):{request:UltimateMoveRequest;expected:UltimateState}|null{
 if(match.status!=='active'||match.state.turn!==match.myMark)return null;
 const expected=ultimateMove(match.state,big,small);
 if(expected===match.state)return null;
 return {request:{matchId:match.id,expectedRevision:match.revision,big,small},expected};
}
export function confirmUltimateMove(value:unknown,ownerId:string,prior:OnlineMatch,expected:UltimateState):OnlineMatch{
 const next=readUltimateMatch(value,ownerId,prior.id);
 if(next.revision===prior.revision||next.myMark!==prior.myMark||next.state.turn!==expected.turn||next.state.nextBig!==expected.nextBig||next.state.cells.some((cell,index)=>cell!==expected.cells[index]))throw Error('Move receipt is not the expected revision. Refresh before retrying.');
 return next;
}
