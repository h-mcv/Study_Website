import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {closetExpressions,closetColors} from './closet-catalog.ts';
export type ClosetCommand={kind:'buy-expression'|'buy-color'|'equip-color'|'preview-expression';id:string};
function ids(value:unknown,defaults:string[]):string[]|null{
 if(value===undefined)return defaults;
 return Array.isArray(value)&&value.every(v=>typeof v==='string'&&v.length>0&&v.length<=120)?[...value]:null;
}
export function readCloset(snapshot:LegacyStudySnapshot){
 const coins=snapshot.coins===undefined?0:snapshot.coins;
 const expressions=ids(snapshot.unlockedExpressions,[]),colors=ids(snapshot.unlockedColors,['classic']);
 if(typeof coins!=='number'||!Number.isSafeInteger(coins)||coins<0||!expressions||!colors)return null;
 const color=closetColors.find(c=>c.id===snapshot.equippedColor&&(c.id==='classic'||colors.includes(c.id)))??closetColors[0]!;
 const pose=closetExpressions.find(e=>e.pose===snapshot.closetPreviewPose&&expressions.includes(e.id))?.pose??'idle';
 return {coins,expressions,colors,color,pose};
}
export function applyClosetCommand(snapshot:LegacyStudySnapshot,command:ClosetCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 const state=readCloset(snapshot);if(!state)return {error:'Saved rewards need recovery before editing.'};
 if(command.kind==='buy-expression'||command.kind==='preview-expression'){
  const item=closetExpressions.find(e=>e.id===command.id);
  if(!item)return {error:'Expression not found.'};
  const owned=state.expressions.includes(item.id);
  if(command.kind==='preview-expression')return owned?{snapshot:{...snapshot,closetPreviewPose:item.pose}}:{error:'Unlock this expression first.'};
  if(owned||state.coins<item.cost)return {error:owned?'Already unlocked.':'Not enough coins.'};
  return {snapshot:{...snapshot,coins:state.coins-item.cost,unlockedExpressions:[...state.expressions,item.id],closetPreviewPose:item.pose}};
 }
 if(command.kind==='buy-color'||command.kind==='equip-color'){
  const color=closetColors.find(c=>c.id===command.id);if(!color)return {error:'Colour not found.'};
  const owned=color.id==='classic'||state.colors.includes(color.id);
  if(command.kind==='equip-color')return owned?{snapshot:{...snapshot,equippedColor:color.id}}:{error:'Unlock this colour first.'};
  if(owned||state.coins<color.cost)return {error:owned?'Already unlocked.':'Not enough coins.'};
  return {snapshot:{...snapshot,coins:state.coins-color.cost,unlockedColors:[...state.colors,color.id],equippedColor:color.id}};
 }
 return {error:'Unknown reward action.'};
}
