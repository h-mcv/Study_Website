import { isRecord, parseLegacyStudySnapshot } from './legacy-snapshot.ts';

export const maxBackupFileBytes=20*1024*1024;
const arrayDomains=['subjects','events','tasks','holidays','exams','reminders','flashcardDecks','topics'] as const;

/** A selected file is untrusted JSON. Bound its size/depth and reject prototype
 * keys rather than silently dropping any field. Never read or persist a file
 * automatically. Legacy full import requires events and tasks arrays. */
export function parseStudyBackupFile(raw:string){
 if(typeof raw!=='string'||raw.length>maxBackupFileBytes)return null;
 const snapshot=parseLegacyStudySnapshot(raw);
 if(!snapshot)return null;
 const pending:{value:unknown;depth:number}[]=[{value:snapshot,depth:0}];
 let visited=0;
 while(pending.length){
  const node=pending.pop()!;
  if(++visited>500000||node.depth>80)return null;
  if(Array.isArray(node.value)){
   for(const value of node.value)pending.push({value,depth:node.depth+1});
  }else if(isRecord(node.value)){
   for(const key of Object.keys(node.value)){
    if(key==='__proto__'||key==='constructor'||key==='prototype')return null;
    pending.push({value:node.value[key],depth:node.depth+1});
   }
  }
 }
 const full=Array.isArray(snapshot.events)&&Array.isArray(snapshot.tasks)&&
  arrayDomains.every(domain=>snapshot[domain]===undefined||Array.isArray(snapshot[domain]));
 return {snapshot,full};
}
