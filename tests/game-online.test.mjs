import test from 'node:test';
import assert from 'node:assert/strict';
import {readLeaderboard,readUltimateLobby,readUltimateMatch,readGamePlayers,readOnlineReceipt,prepareUltimateMove,confirmUltimateMove} from '../preview/src/features/games/game-online.ts';
const ownerId='owner',other='opponent';
const row={id:'match',game_type:'ultimate_ttt',player_x:ownerId,player_o:other,player_x_name:'Owner',player_o_name:'Opponent',board:{},turn:'x',status:'active',updated_at:'2026-12-09T12:00:00Z'};
test('leaderboard validates exact owner and game, protects opted-out records and displays names only',()=>{
 const response={ownerId,gameId:'snake',visible:true,revision:'r1',entries:[{user_id:other,display_name:'other@example.com',score:40},{user_id:ownerId,display_name:'Owner',score:30}],ownRank:2,ownScore:30};
 const data=readLeaderboard(response,ownerId,'snake');
 assert.equal(data.entries[0].name,'Student');assert.equal(data.entries[1].mine,true);
 assert.throws(()=>readLeaderboard(response,'different','snake'));
 assert.throws(()=>readLeaderboard(response,ownerId,'2048'));
 assert.throws(()=>readLeaderboard({...response,visible:false},ownerId,'snake'));
 assert.throws(()=>readLeaderboard({...response,entries:[...response.entries].reverse()},ownerId,'snake'));
 assert.throws(()=>readLeaderboard({...response,entries:[response.entries[0],response.entries[0]]},ownerId,'snake'));
});
test('online match reads reject unrelated identities, inconsistent boards and non-owned invites',()=>{
 const lobby=readUltimateLobby({ownerId,invites:[{id:'invite',game_type:'ultimate_ttt',status:'pending',inviter_id:other,invitee_id:ownerId,inviter_name:'Opponent'}],matches:[row]},ownerId);
 assert.equal(lobby.invites[0].direction,'incoming');assert.equal(lobby.matches[0].myMark,'X');
 assert.throws(()=>readUltimateLobby({ownerId,invites:[],matches:[{...row,player_x:'stranger'}]},ownerId));
 assert.throws(()=>readUltimateLobby({ownerId,invites:[{id:'invite',game_type:'ultimate_ttt',status:'pending',inviter_id:'x',invitee_id:'y'}],matches:[]},ownerId));
 assert.throws(()=>readUltimateMatch({ownerId,match:{...row,turn:'o'}},ownerId,'match'));
 assert.throws(()=>readUltimateMatch({ownerId,match:row},ownerId,'wrong'));
 assert.throws(()=>readGamePlayers({ownerId,players:[{user_id:ownerId,name:'Me'}]},ownerId));
 assert.deepEqual(readGamePlayers({ownerId,players:[{user_id:other,name:'Opponent',email:'private@example.com'}]},ownerId),[{id:other,name:'Opponent'}]);
 assert.throws(()=>readOnlineReceipt({ownerId:'foreign',ok:true},ownerId));
});
test('online move sends only coordinates and revision, rejects illegal turns and verifies exact receipt',()=>{
 const match=readUltimateMatch({ownerId,match:row},ownerId,'match');
 const prepared=prepareUltimateMove(match,0,4);
 assert.deepEqual(prepared.request,{matchId:'match',expectedRevision:row.updated_at,big:0,small:4});
 const cells=Array(81).fill(null);cells[4]='x';
 const updated={...row,board:{cells,nextBig:4},turn:'o',updated_at:'2026-12-09T12:01:00Z'};
 const accepted=confirmUltimateMove({ownerId,match:updated},ownerId,match,prepared.expected);
 assert.equal(accepted.state.nextBig,4);
 assert.equal(prepareUltimateMove(accepted,4,0),null);
 assert.equal(prepareUltimateMove(match,9,0),null);
 assert.throws(()=>confirmUltimateMove({ownerId,match:{...updated,updated_at:row.updated_at}},ownerId,match,prepared.expected));
 assert.throws(()=>confirmUltimateMove({ownerId,match:{...updated,board:{cells,nextBig:3}}},ownerId,match,prepared.expected));
});
