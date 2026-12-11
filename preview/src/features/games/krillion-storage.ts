import sites from '../../../../config/site-variants.json' with {type:'json'};
import {shareText} from './krillion-rules.ts';
type Brand=keyof typeof sites;
/** Preserve the original storage namespace on the canonical student sites.
 * Isolated previews must not mix test progress across the two site variants. */
export function diveStoragePrefix(origin:string,brand:Brand):string{
 return brand!=='hub'&&origin===sites[brand].origin?'ok:':'studylc-react-preview:'+brand+':ok:';
}
export function diveStorageKey(prefix:string,key:string):string{return prefix+key;}
export function diveShareText(day:number,results:readonly {score:number;tier:string|null}[],mode:'daily'|'practice',brand:Brand,includeLink:boolean){
 const text=shareText(day,results).replace('OpenKrillion #',mode==='daily'?'OpenKrillion #':'OpenKrillion practice #');
 return text.replace('\nhttps://openkrillion.com',includeLink?'\n'+sites[brand].origin+'/openkrillion/':'');
}
/** Never automatically copy unscoped preview data or change its bytes. */
export function hasUnscopedPreviewDives(storage:Pick<Storage,'getItem'>,prefix:string){
 if(prefix==='ok:')return false;
 try{return ['local-runs','history','settings','local-feedback','run'].some(key=>storage.getItem('ok:'+key)!==null);}catch{return false;}
}
