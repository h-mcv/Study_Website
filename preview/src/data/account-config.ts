/** Account selection is fail-closed. Production credentials are never selected on preview origins. */
export type StudyAccountConfig=Readonly<{mode:'production'|'staging';projectUrl:string;publicKey:string;storageKey:string}>;
const origins={lc:'https://studylc.vercel.app',jc:'https://studyjc.vercel.app',hub:'https://speedystudy.vercel.app'};
const validKey=(key:string|undefined):key is string=>typeof key==='string'&&/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
export function resolveAccountConfig(input:{variant:string;origin:string;stagingKey:string|undefined;productionKey:string|undefined;productionCandidate:boolean}):StudyAccountConfig|null{
 const {variant,origin,stagingKey,productionKey,productionCandidate}=input;
 if(variant!=='lc'&&variant!=='jc')return null;
 if(productionCandidate){
  if(origin!==origins[variant]||stagingKey||!validKey(productionKey))return null;
  return Object.freeze({mode:'production',projectUrl:'https://rlwfxvnwekkyfslxltus.supabase.co',publicKey:productionKey,storageKey:'sb-rlwfxvnwekkyfslxltus-auth-token'});
 }
 if(productionKey||Object.values(origins).includes(origin)||!validKey(stagingKey))return null;
 return Object.freeze({mode:'staging',projectUrl:'https://qsvttqhjbrxoqynwvqwt.supabase.co',publicKey:stagingKey,storageKey:'studylc-react-staging-'+variant});
}
