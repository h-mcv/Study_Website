import { irishForms, irishVerbs, spanishForms } from '../../../../study-prep/verbs.js';

export const irishChoices:readonly string[]=irishVerbs;
export const spanishExamples=['hablar','comer','vivir','ser','estar','tener','ir','hacer','decir','poder','querer','venir','poner','salir','ver','dar','saber'] as const;
const regularPresets=new Set(['hablar','comer','vivir','estudiar','aprender','escribir']);
const knownFuture=new Set([...spanishExamples,'haber','caber','valer',...regularPresets]);
const knownImperfect=new Set([...spanishExamples,...regularPresets]);
export const spanishTenses=['present','preterite','imperfect','future'] as const;
export type SpanishTense=typeof spanishTenses[number];
const people=['yo','tú','él / ella / usted','nosotros / nosotras','vosotros / vosotras','ellos / ellas / ustedes'] as const;
const irishTenses=['Past (an aimsir chaite)','Present (an aimsir láithreach)','Future (an aimsir fháistineach)'] as const;
export type ConjugationRow={label:string;answer:string};
const normalize=(text:string)=>text.normalize('NFC').trim().toLocaleLowerCase().replace(/[‘’]/g,"'");

export function answerMatches(input:string,expected:string){return normalize(input)===normalize(expected);}

export function conjugateIrish(raw:string):ConjugationRow[]{
 const verb=normalize(raw);
 if(!irishChoices.includes(verb))throw new Error('Choose one of the eleven supported irregular Irish verbs.');
 const forms=irishForms(verb);
 if(!forms||forms.length!==3)throw new Error('This verb is unavailable.');
 return irishTenses.map((label,i)=>({label,answer:forms[i]!}));
}

export function conjugateSpanish(raw:string,tense:SpanishTense,regularConfirmed=false):ConjugationRow[]{
 const verb=normalize(raw);
 if(!spanishTenses.includes(tense))throw new Error('Choose a supported tense.');
 if(verb.length>80||verb.length<3&&verb!=='ir'||!/^[a-záéíóúüñ]*(ar|er|ir)$/.test(verb))throw new Error('Enter a Spanish infinitive ending in -ar, -er or -ir.');
 // The underlying future function accepts any infinitive. Require explicit
 // confirmation for unknown stems to avoid silently inventing irregular forms.
 if(tense==='future'&&!knownFuture.has(verb)&&!regularConfirmed)throw new Error('This future stem is not verified here. Confirm the regular pattern only if you know it applies.');
 const regular=regularConfirmed||regularPresets.has(verb)||tense==='imperfect'&&knownImperfect.has(verb);
 const forms=spanishForms(verb,tense,regular);
 if(!Array.isArray(forms)||forms.length!==6||forms.some((form:unknown)=>typeof form!=='string'||!form))throw new Error('These forms are unavailable.');
 return people.map((label,i)=>({label,answer:forms[i]!}));
}
