import { isRecord } from '../../data/legacy-snapshot.ts';

// Preserve the original language wordbank's stable tense IDs and labels.
const defaultTenses=[
 {id:'present',label:'Present',group:'Present'},
 {id:'preterite',label:'Preterite / Simple past',group:'Past'},
 {id:'imperfect',label:'Imperfect',group:'Past'},
 {id:'perfect',label:'Perfect (compound past)',group:'Past'},
 {id:'pluperfect',label:'Pluperfect',group:'Past'},
 {id:'future',label:'Future',group:'Future'},
 {id:'conditional',label:'Conditional',group:'Other'},
 {id:'subjunctive',label:'Present subjunctive',group:'Other'}
] as const;
const irishTenses=[
 {id:'present',label:'Aimsir Láithreach (Present)',group:'Present'},
 {id:'past',label:'Aimsir Chaite (Past)',group:'Past'},
 {id:'habitual-past',label:'Aimsir Ghnáthchaite (Habitual past)',group:'Past'},
 {id:'future',label:'Aimsir Fháistineach (Future)',group:'Future'},
 {id:'conditional',label:'Modh Coinníollach (Conditional)',group:'Other'},
 {id:'imperative',label:'Modh Ordaitheach (Imperative)',group:'Other'}
] as const;
export function tenseCatalogue(taxonomyId:unknown){return taxonomyId==='irish'?irishTenses:defaultTenses;}
export function readLearnedTenses(raw:unknown,subjectId:string):string[]|null{
 if(raw===undefined)return [];
 if(!isRecord(raw))return null;
 const value=Object.hasOwn(raw,subjectId)?raw[subjectId]:undefined;
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.some(v=>typeof v!=='string'||!v.trim()))return null;
 return [...new Set(value as string[])];
}
