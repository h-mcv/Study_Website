export const TRANSLATE_LANGUAGES = [['en','English'],['es','Spanish'],['fr','French'],['de','German'],['it','Italian'],
                ['pt','Portuguese'],['nl','Dutch'],['ru','Russian'],['pl','Polish'],['sv','Swedish'],['no','Norwegian'],
                ['da','Danish'],['fi','Finnish'],['el','Greek'],['tr','Turkish'],['uk','Ukrainian'],['cs','Czech'],
                ['ro','Romanian'],['hu','Hungarian'],['ga','Irish'],['zh','Chinese (Simplified)'],['ja','Japanese'],
                ['ko','Korean'],['ar','Arabic'],['hi','Hindi'],['bn','Bengali'],['ur','Urdu'],['vi','Vietnamese'],
                ['th','Thai'],['id','Indonesian'],['he','Hebrew'],['sw','Swahili'],['af','Afrikaans'],['la','Latin']];
            
export function googleResult(data:unknown){if(!Array.isArray(data)||!Array.isArray(data[0]))throw Error('Invalid response');const value=data[0].map((c:unknown)=>Array.isArray(c)&&typeof c[0]==='string'?c[0]:'').join('').trim();if(!value)throw Error('Empty translation');return value;}
type MemoryResponse={matches?:{quality?:number;translation?:string}[];responseData?:{translatedText?:string}};
export function memoryResult(data:unknown){if(!data||typeof data!=='object')throw Error('Invalid response');const d=data as MemoryResponse;const match=Array.isArray(d.matches)?d.matches.filter(m=>m&&Number(m.quality)>0&&typeof m.translation==='string').sort((a,b)=>Number(b.quality)-Number(a.quality))[0]:undefined;const value=match?.translation??d.responseData?.translatedText;if(typeof value!=='string'||!value.trim())throw Error('Empty translation');return value.trim();}
export async function translateText(text:string,source:string,target:string,signal:AbortSignal,request:typeof fetch=fetch){
 const clean=text.trim();if(!clean||clean.length>500)throw Error('Enter between 1 and 500 characters.');
 const valid=(id:string)=>TRANSLATE_LANGUAGES.some(([code])=>code===id);
 if(!valid(source)||!valid(target))throw Error('Invalid language');if(source===target)return clean;
 const google='https://translate.googleapis.com/translate_a/single?'+new URLSearchParams({client:'gtx',sl:source,tl:target,dt:'t',q:clean});
 try{const res=await request(google,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error('Provider unavailable');return googleResult(await res.json());}catch(e){if(signal.aborted)throw e;}
 const fallback='https://api.mymemory.translated.net/get?'+new URLSearchParams({q:clean,langpair:source+'|'+target});
 const res=await request(fallback,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error('Provider unavailable');return memoryResult(await res.json());
}
