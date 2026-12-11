import {isRecord} from '../../data/legacy-snapshot.ts';
import {generatedFormats,type GeneratedCard,type GenerateInput} from './generated-cards.ts';

export type GeneratedDraftValues={subject:string;deckId:string;topic:string;notes:string;format:GenerateInput['format'];count:string;cards:(GeneratedCard&{include:boolean})[];outline:string;notices:string[];baseline:string;hadImages:boolean};
export type GeneratedDeviceDraft={version:1;owner:string;brand:'lc'|'jc';savedAt:number;values:GeneratedDraftValues};
const bounded=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max;
export function readGeneratedDraft(raw:string,owner:string,brand:'lc'|'jc'):GeneratedDeviceDraft|null{
 if(raw.length>600000)return null;
 try{
  const v:unknown=JSON.parse(raw);
  if(!isRecord(v)||v.version!==1||v.owner!==owner||v.brand!==brand||typeof v.savedAt!=='number'||!Number.isFinite(v.savedAt)||!isRecord(v.values))return null;
  const p=v.values;
  if(!bounded(p.subject,300)||!bounded(p.deckId,300)||!bounded(p.topic,120)||!bounded(p.notes,18000)||
   p.format!=='mixed'&&!generatedFormats.includes(p.format as GeneratedCard['format'])||!['5','10','20','30','40'].includes(String(p.count))||typeof p.count!=='string'||
   !bounded(p.outline,15000)||!bounded(p.baseline,300)||typeof p.hadImages!=='boolean'||!Array.isArray(p.notices)||p.notices.length>40||!p.notices.every(n=>bounded(n,1000))||
   !Array.isArray(p.cards)||p.cards.length>40||p.cards.length>0&&(!p.baseline||!p.subject)||
   !p.cards.every(c=>isRecord(c)&&generatedFormats.includes(c.format as GeneratedCard['format'])&&bounded(c.front,2000)&&bounded(c.back,8000)&&typeof c.include==='boolean'))return null;
  // Only restore the explicit text fields, including temporarily invalid edits; never restore arbitrary payloads or image bytes.
  return {version:1,owner,brand,savedAt:v.savedAt,values:{subject:p.subject,deckId:p.deckId,topic:p.topic,notes:p.notes,format:p.format as GenerateInput['format'],count:p.count,cards:p.cards.map(c=>({format:c.format,front:c.front,back:c.back,include:c.include})),outline:p.outline,notices:p.notices,baseline:p.baseline,hadImages:p.hadImages}} as GeneratedDeviceDraft;
 }catch{return null;}
}
type StoragePort=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export function generatedDraftStore(storage:StoragePort,owner:string,brand:'lc'|'jc'){
 const key='study-react:generated-form:v1:'+brand+':'+encodeURIComponent(owner);
 return {
  read(){try{const raw=storage.getItem(key);return {available:true,raw,draft:raw===null?null:readGeneratedDraft(raw,owner,brand)};}catch{return {available:false,raw:null,draft:null};}},
  put(values:GeneratedDraftValues,expected:string|null,now=Date.now()){
   try{const raw=JSON.stringify({version:1,owner,brand,savedAt:now,values});if(!readGeneratedDraft(raw,owner,brand)||storage.getItem(key)!==expected)return null;
    storage.setItem(key,raw);return storage.getItem(key)===raw?raw:null;
   }catch{return null;}
  },
  remove(expected:string){try{if(!readGeneratedDraft(expected,owner,brand)||storage.getItem(key)!==expected)return false;storage.removeItem(key);return storage.getItem(key)===null;}catch{return false;}}
 };
}
