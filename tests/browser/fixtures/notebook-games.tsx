import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {NotebookMathsDraft} from '../../../preview/src/features/classes/NotebookOutput';
import {Notes} from '../../../preview/src/features/classes/Notes';
import {readClassRecords} from '../../../preview/src/features/classes/class-records';
import {applyNoteCommand,type NoteCommand} from '../../../preview/src/features/classes/note-commands';
import {Games} from '../../../preview/src/features/games/Games';
import {ParityContext} from '../../../preview/src/parity/presentation';
import {GameLeaderboard,OnlineUltimate} from '../../../preview/src/features/games/OnlineGames';
import {ultimateMove,startUltimate} from '../../../preview/src/features/games/association-model';
import type {GameOnlinePort,UltimateMoveRequest} from '../../../preview/src/features/games/game-online';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';

let snapshot:LegacyStudySnapshot={settings:{},subjects:[{id:'m',name:'Maths'}],subjectNoteSections:[{id:'s',subjectId:'m',name:'General'}],subjectNotes:[
 {id:'equation',subjectId:'m',sectionId:'s',title:'Equation note',type:'document',html:'<p>Formula <math-field virtual-keyboard-mode="manual" value="x^2"></math-field></p>',updatedAt:10},
 {id:'drawing',subjectId:'m',sectionId:'s',title:'Drawing note',type:'maths',board:{canvasWidth:1000,canvasHeight:640,shapes:[{id:'rectangle',t:'rect',x:100,y:100,w:200,h:100,color:'#123456',sw:4,custom:'keep'}]},gridSize:28,updatedAt:10},
 {id:'legacy',subjectId:'m',sectionId:'s',title:'Legacy rich block',type:'maths',board:{canvasWidth:2200,canvasHeight:1600,shapes:[]},blocks:[{id:'rich-block',x:100,y:100,w:400,h:200,html:'<p><b>Original</b> <math-field value="x^2"></math-field></p>',future:'keep'}],updatedAt:10}
]};
const ownerId='fixture-owner',other='fixture-peer';
let visible=true,visibilityRevision=1,score=0,matchRevision=1,game=startUltimate();
let invitePending=true;
const requests:unknown[]=[];
let notebookPending=false;
const questionDrafts:{subjectId:string;noteId:string;question:string;name:string|null;type:string|null;size:number|null}[]=[];
const pendingChanged=(pending:boolean)=>{notebookPending=pending;};
function mathsHandoff(draft:NotebookMathsDraft){questionDrafts.push({subjectId:draft.subjectId,noteId:draft.noteId,question:draft.question,name:draft.image?.name??null,type:draft.image?.type??null,size:draft.image?.size??null});}
const exact=(signal:AbortSignal)=>{if(signal.aborted)throw Error('Cancelled.');};
function leaderboard(){
 return {ownerId,gameId:'snake',visible,revision:String(visibilityRevision),entries:[{user_id:other,display_name:'Peer',score:40},...(visible&&score?[{user_id:ownerId,display_name:'Owner',score}]:[])],ownRank:visible&&score?2:null,ownScore:visible&&score?score:null};
}
function match(){return {id:'match',game_type:'ultimate_ttt',player_x:ownerId,player_o:other,player_x_name:'Owner',player_o_name:'Peer',board:{cells:game.cells.map(mark=>mark?.toLowerCase()??null),nextBig:game.nextBig},turn:game.turn.toLowerCase(),status:'active',updated_at:new Date(1000*matchRevision).toISOString()};}
const port:GameOnlinePort={
 ownerId,
 async leaderboard(_gameId,signal){exact(signal);return leaderboard();},
 async setLeaderboardVisibility(input,signal){exact(signal);requests.push(input);if(input.expectedRevision!==String(visibilityRevision))throw Error('Conflict.');visible=input.show;visibilityRevision++;if(!visible)score=0;return leaderboard();},
 async publishSavedScore(input,signal){exact(signal);requests.push(input);if(input.expectedRevision!==String(visibilityRevision)||!visible)throw Error('Conflict.');score=25;return leaderboard();},
 async ultimateLobby(signal){exact(signal);return {ownerId,invites:invitePending?[{id:'invite',game_type:'ultimate_ttt',status:'pending',inviter_id:other,invitee_id:ownerId,inviter_name:'Peer'}]:[],matches:[match()]};},
 async searchPlayers(query,signal){exact(signal);requests.push({query});return {ownerId,players:[{user_id:other,name:'Peer',email:'private@example.test'}]};},
 async sendChallenge(input,signal){exact(signal);requests.push(input);return {ownerId,ok:true};},
 async respondChallenge(input,signal){exact(signal);requests.push(input);invitePending=false;return {ownerId,ok:true};},
 async ultimateMatch(_id,signal){exact(signal);return {ownerId,match:match()};},
 async moveUltimate(input:UltimateMoveRequest,signal){exact(signal);requests.push(input);if(input.expectedRevision!==match().updated_at)throw Error('Conflict.');const next=ultimateMove(game,input.big,input.small);if(next===game)throw Error('Illegal move.');game=next;matchRevision++;return {ownerId,match:match()};}
};
export function read(){return {snapshot,requests,visible,score,game,notebookPending,questionDrafts};}
function Fixture(){
 const [current,setCurrent]=useState(snapshot);
 async function save(command:NoteCommand){const result=applyNoteCommand(snapshot,command);if('error' in result)return false;snapshot=result.snapshot;setCurrent(snapshot);return true;}
 return <main className="sl-ui"><section aria-label="Notebook fixture"><Notes subject={readClassRecords(current)[0]!} snapshot={current} save={save} mathsHandoff={mathsHandoff} onPendingChange={pendingChanged}/></section><GameLeaderboard port={port} gameId="snake"/><OnlineUltimate port={port}/><ParityContext.Provider value={{identity:{status:'guest',yearGroup:'',firstName:''},reportIdentity:()=>{},authMode:null,authVisible:false}}><Games/></ParityContext.Provider></main>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
