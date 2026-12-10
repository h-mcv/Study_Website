import {isRecord} from '../../data/legacy-snapshot.ts';
import {legacyRasterUrl} from './legacy-raster.ts';
export type DiagramPoint={id:string;x:number;y:number;label:string};
export type DeckDiagram={imageDataUrl:string|null;points:DiagramPoint[]};
const coordinate=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
export function readDeckDiagram(raw:unknown):DeckDiagram|null{
 if(raw===undefined||raw===null)return {imageDataUrl:null,points:[]};
 if(!isRecord(raw)||!Array.isArray(raw.points)||raw.points.length>250)return null;
 try{
  const image=raw.imageDataUrl===null?null:legacyRasterUrl(raw.imageDataUrl);
  if(raw.imageDataUrl!==null&&!image||!image&&raw.points.length)return null;
  const points:DiagramPoint[]=[],ids=new Set<string>();
  for(const p of raw.points){
   if(!isRecord(p)||typeof p.id!=='string'||!p.id.trim()||p.id.length>300||ids.has(p.id)||!coordinate(p.x)||!coordinate(p.y)||typeof p.label!=='string'||!p.label.trim()||p.label.length>500)return null;
   ids.add(p.id);points.push({id:p.id,x:p.x,y:p.y,label:p.label});
  }
  return {imageDataUrl:image,points};
 }catch{return null;}
}
export function readDiagramDraft(raw:string):DeckDiagram|null{
 try{return readDeckDiagram(JSON.parse(raw));}catch{return null;}
}
export function mergeDeckDiagram(previous:unknown,proposed:unknown):Record<string,unknown>|null{
 const old=readDeckDiagram(previous),next=readDeckDiagram(proposed);
 if(!old||!next?.imageDataUrl)return null;
 const stored=isRecord(previous)?previous:{};
 const oldPoints=Array.isArray(stored.points)?stored.points:[];
 return {...stored,imageDataUrl:next.imageDataUrl,points:next.points.map(p=>({...oldPoints.find(row=>isRecord(row)&&row.id===p.id),...p}))};
}
export function correctDiagramLabel(expected:string,entered:string){return !!entered.trim()&&expected.trim().toLowerCase()===entered.trim().toLowerCase();}
