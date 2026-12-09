import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { applyPlannerCommand } from '../planner/planner-commands.ts';

export function setupSubjects(snapshot:LegacyStudySnapshot,names:string[]){
 if(snapshot.settings.onboarded===true)return {error:'This workspace is already set up.'} as const;
 if(!Array.isArray(names)||!names.length||names.length>30||names.some(name=>typeof name!=='string'||!name.trim()||name.trim().length>160))
  return {error:'Enter between one and thirty subject names.'} as const;
 if(snapshot.subjects!==undefined&&!Array.isArray(snapshot.subjects))return {error:'Existing subjects require recovery.'} as const;
 if(Array.isArray(snapshot.subjects)&&snapshot.subjects.length)return {error:'Existing subjects are retained. Manage them in the planner instead.'} as const;
 let current=snapshot;
 for(const name of names){
   const result=applyPlannerCommand(current,{kind:'save-subject',title:name});
   if('error' in result)return result;
   current=result.snapshot;
 }
 return {snapshot:{...current,settings:{...current.settings,onboarded:true}}};
}

export function parseSetupSubjects(text:string){return text.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);}
