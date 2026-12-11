import {classifySubject,subjectTaxonomy,type SubjectProfile} from '../../data/subject-profile.ts';
const aliases:Readonly<Record<string,readonly string[]>>={
 history:['history','history----later-modern','history--early-modern'],
 mandarin:['mandarin','mandarin-chinese'],
 lcvp:['lcvp','link-modules']
};
/** Known taxonomy identities only; a deliberately custom subject is not
 * guessed from a near match. Undefined preserves manual handling. */
export function archiveSubjectKeys(name:string,profile?:Pick<SubjectProfile,'taxonomyId'>):readonly string[]|undefined{
 const id=profile===undefined?classifySubject(name)?.id:profile.taxonomyId;
 if(!id||!subjectTaxonomy.some(t=>t.id===id))return undefined;
 return aliases[id]??[id];
}
export function archiveSubjectCompatible(subjectKey:string,name:string,profile?:Pick<SubjectProfile,'taxonomyId'>){
 const keys=archiveSubjectKeys(name,profile);
 return !keys||keys.includes(subjectKey);
}
