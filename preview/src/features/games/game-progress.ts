import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

export const scoreGames=['higherlower','snake','2048','simon','whackamole','breakout','flappybird','blockblast','jellybusters','crossyroad'] as const;
export const winGames=['solitaire','blackjack','tictactoe','minesweeper','wordle','crossword','connections','ultimatettt','wordassoc'] as const;
export type ProgressGameId=typeof scoreGames[number]|typeof winGames[number];
export type GamePreferenceValue=string|number;
export type GameProgressCommand={gameId:ProgressGameId;score?:number;expectedWins?:number;addWins?:number;completedLevels?:string[];preferences?:Record<string,GamePreferenceValue>;expectedPreferences?:Record<string,unknown>};
export type GameProgress={score:number;wins:number;completedLevels:string[];preferences:Readonly<Record<string,unknown>>};
const scores=new Set<string>(scoreGames),wins=new Set<string>(winGames);
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=2147483647;
const validLevel=(value:unknown):value is string=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
export function progressGameId(value:unknown):value is ProgressGameId{return typeof value==='string'&&(scores.has(value)||wins.has(value));}
function map(value:unknown){return value===undefined?{}:isRecord(value)?value:null;}
export function readGameProgress(snapshot:LegacyStudySnapshot|undefined,id:ProgressGameId):GameProgress|null{
 if(!snapshot||!progressGameId(id))return null;
 const scoreMap=map(snapshot.gameHighScores),winMap=map(snapshot.gameWins),settings=map(snapshot.gameSettings);
 if(!scoreMap||!winMap||!settings)return null;
 const score=scoreMap[id]??0,win=winMap[id]??0,preferences=map(settings[id]);
 if(!count(score)||!count(win)||!preferences)return null;
 const completed=preferences.completed??[];
 if(id==='wordassoc'&&(!Array.isArray(completed)||!completed.every(validLevel)||completed.length>10000))return null;
 return {score,wins:win,completedLevels:id==='wordassoc'&&Array.isArray(completed)?[...new Set(completed as string[])]:[],preferences};
}
export function validGamePreference(id:ProgressGameId,key:string,value:unknown):value is GamePreferenceValue{
 if(id==='snake')return key==='speed'&&['slow','normal','fast','extreme'].includes(String(value))&&typeof value==='string'||key==='boardSize'&&['small','medium','large'].includes(String(value))&&typeof value==='string'||key==='walls'&&['solid','wrap'].includes(String(value))&&typeof value==='string';
 return id==='jellybusters'&&key==='levelIndex'&&typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=1000;
}
/** Account writer calls this against its verified snapshot. Scores and completed
 * level identities are monotonic; counted wins and preferences require a precondition.
 * Existing fields and unknown game preferences are not replaced.
 */
export function applyGameProgressCommand(snapshot:LegacyStudySnapshot,command:GameProgressCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 const id=command.gameId,current=readGameProgress(snapshot,id);
 if(!current)return {error:'Game records need review before editing.'};
 let next:LegacyStudySnapshot=snapshot,preferences={...current.preferences};
 let changed=false;
 if(command.score!==undefined){
  if(!scores.has(id)||!count(command.score)||command.score===0)return {error:'Invalid game score.'};
  if(command.score>current.score){next={...next,gameHighScores:{...map(next.gameHighScores),[id]:command.score}};changed=true;}
 }
 if(command.addWins!==undefined){
  if(!wins.has(id)||id==='wordassoc'||!count(command.addWins)||command.addWins<1||command.addWins>1000||command.expectedWins!==current.wins||!count(current.wins+command.addWins))return {error:'Win total changed or is invalid.'};
  next={...next,gameWins:{...map(next.gameWins),[id]:current.wins+command.addWins}};changed=true;
 }
 if(command.completedLevels!==undefined){
  if(id!=='wordassoc'||!Array.isArray(command.completedLevels)||command.completedLevels.length>1000||!command.completedLevels.every(validLevel))return {error:'Invalid completed levels.'};
  const union=[...new Set([...current.completedLevels,...command.completedLevels])];
  if(union.length>10000)return {error:'Too many completed levels.'};
  if(union.length>current.completedLevels.length){
   // Preserve the original list, including any historical duplicates.
   const old=Array.isArray(preferences.completed)?preferences.completed:[];
   preferences={...preferences,completed:[...old,...union.filter(level=>!current.completedLevels.includes(level))]};changed=true;
  }
  if(union.length>current.wins){next={...next,gameWins:{...map(next.gameWins),[id]:union.length}};changed=true;}
 }
 if(command.preferences!==undefined){
  if(!isRecord(command.preferences)||!isRecord(command.expectedPreferences))return {error:'Missing game preference precondition.'};
  for(const [key,value] of Object.entries(command.preferences)){
   if(!validGamePreference(id,key,value)||!Object.hasOwn(command.expectedPreferences,key)||command.expectedPreferences[key]!== (current.preferences[key]??null))return {error:'Game preference changed or is invalid.'};
   if(preferences[key]!==value){preferences={...preferences,[key]:value};changed=true;}
  }
 }
 if(command.preferences!==undefined||command.completedLevels!==undefined){
  if(JSON.stringify(preferences)!==JSON.stringify(current.preferences))next={...next,gameSettings:{...map(next.gameSettings),[id]:preferences}};
 }
 return {snapshot:changed?next:snapshot};
}
