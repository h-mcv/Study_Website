import {pagesOrigin,pagesProjectBase} from '../../pages-path.ts';
export const authModes=['signup','oauth','recovery'] as const;
export type AuthReturnMode=typeof authModes[number];
export type AuthReturn={status:'code';mode:AuthReturnMode;code:string}|{status:'invalid'};

export function authReturnUrl(origin:string,mobile:boolean,mode:AuthReturnMode){
 const target=origin===pagesOrigin?pagesProjectBase+(mobile?'mobile/':'account-preview/'):(mobile?'/mobile/':'/account-preview');
 const url=new URL(target,origin);
 if(url.protocol!=='https:'||url.origin!==origin||!authModes.includes(mode))throw new Error('Invalid account return origin.');
 url.searchParams.set('auth',mode);
 return url.href;
}

export function readAuthReturn(href:string):AuthReturn|null{
 const url=new URL(href);
 const callbackPath=url.origin===pagesOrigin&&url.pathname.startsWith(pagesProjectBase)?'/'+url.pathname.slice(pagesProjectBase.length):url.pathname;
 if(url.origin===pagesOrigin&&!url.pathname.startsWith(pagesProjectBase))return null;
 if(!['/account-preview','/account-preview/','/account-preview.html','/account-preview/index.html','/mobile/','/mobile/index.html'].includes(callbackPath))return null;
 const mode=url.searchParams.get('auth');
 const codes=url.searchParams.getAll('code');
 if(!mode&&!codes.length&&!url.searchParams.has('error'))return null;
 if(url.protocol!=='https:'||url.searchParams.getAll('auth').length!==1||!authModes.includes(mode as AuthReturnMode)
   ||codes.length!==1||!codes[0]||codes[0].length>2048||!/^[A-Za-z0-9._~-]+$/.test(codes[0])||url.hash||url.searchParams.has('error'))
   return {status:'invalid'};
 return {status:'code',mode:mode as AuthReturnMode,code:codes[0]};
}

/** Bind the password update to the exact verified JWT, even if the SDK session
 * changes in another tab while the user is submitting the recovery form.
 */
export function createRecoveryFetch(origin:string,transport:typeof fetch,locked:()=>boolean=()=>false){
 let expected:{token:string;isCurrent:()=>boolean}|null=null;
 return {
  fetch:((input:RequestInfo|URL,init?:RequestInit)=>{
   const url=new URL(input instanceof Request?input.url:String(input),origin);
   const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
   if(url.origin===origin&&locked()&&!url.pathname.startsWith('/auth/v1/'))return Promise.reject(new Error('Account requests are locked during password recovery.'));
   if(url.origin===origin&&url.pathname==='/auth/v1/user'&&method==='PUT'){
    const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
    if(!expected||!expected.isCurrent()||headers.get('authorization')!=='Bearer '+expected.token)return Promise.reject(new Error('Password update identity changed.'));
   }
   return transport(input,init);
  }) as typeof fetch,
  async bound<T>(token:string,action:()=>Promise<T>,isCurrent:()=>boolean=()=>true){
   if(expected||!token)throw new Error('A recovery update is already active.');
   expected={token,isCurrent};
   try{return await action();}finally{expected=null;}
  }
 };
}
export function validNewPassword(password:string,confirmation:string){
 return password.length>=8&&password.length<=500&&password===confirmation;
}

type LegacyReturn={status:'tokens';mode:'signup'|'oauth'|'recovery';accessToken:string;refreshToken:string}|{status:'invalid'};

/** Old Supabase email/OAuth links returned bearer tokens in a fragment.
 * Only the canonical production candidate may opt in to this migration path.
 * Never log or persist the fragment, and do not accept ambiguous parameters.
 */
export function readLegacyAuthReturn(href:string):LegacyReturn|null {
 const url=new URL(href),fields=new URLSearchParams(url.hash.slice(1));
 if(!['access_token','refresh_token','error','error_code','type'].some(key=>fields.has(key)))return null;
 const access=fields.get('access_token'),refresh=fields.get('refresh_token'),mode=fields.get('type');
 const known=['access_token','refresh_token','token_type','type','expires_at','expires_in','provider_token','provider_refresh_token','error','error_code','error_description'];
 if(url.protocol!=='https:'||url.searchParams.has('code')||url.searchParams.has('auth')||url.searchParams.has('error')||
  [...fields.keys()].some(key=>!known.includes(key)||fields.getAll(key).length!==1)||
  ['error','error_code','error_description'].some(key=>fields.has(key))||
  fields.get('token_type')?.toLowerCase()!=='bearer'||
  !access||access.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(access)||
  !refresh||refresh.length>2048||!/^[A-Za-z0-9._~-]+$/.test(refresh)||
  (mode!==null&&mode!=='signup'&&mode!=='recovery'))
   return {status:'invalid'};
 return {status:'tokens',mode:mode==='recovery'?'recovery':mode==='signup'?'signup':'oauth',accessToken:access,refreshToken:refresh};
}

type RecoveryStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const blocked='invalid-recovery-lock';
export function recoveryOwner(marker:string|null):string|null {
 if(!marker)return null;
 const match=/^recovery:[a-zA-Z0-9-]{1,128}:([a-zA-Z0-9-]{1,128})$/.exec(marker);
 return match?.[1]??null;
}
/** Origin-wide, separate from the SDK token slot. Pending is deliberately
 * written before an auth exchange can publish a recovery session to peers.
 * A lost/invalid marker is fail-closed; never clear a newer peer's marker.
 */
export function createRecoveryLock(storage:RecoveryStorage,key:string){
 function read(){try{return storage.getItem(key);}catch{return blocked;}}
 function write(value:string){
  try{storage.setItem(key,value);return read()===value;}catch{return false;}
 }
 return {
  read,
  begin(nonce:string){
   if(read()!==null||!/^[a-zA-Z0-9-]{1,128}$/.test(nonce))return null;
   const pending='pending:'+nonce;
   return write(pending)?pending:null;
  },
  confirm(pending:string,owner:string){
   if(!/^pending:[a-zA-Z0-9-]{1,128}$/.test(pending)||read()!==pending||!/^[a-zA-Z0-9-]{1,128}$/.test(owner))return null;
   const confirmed='recovery:'+pending.slice(8)+':'+owner;
   return write(confirmed)?confirmed:null;
  },
  clear(expected:string){
   if(expected===blocked||read()!==expected)return false;
   try{storage.removeItem(key);return read()===null;}catch{return false;}
  }
 };
}

/** A persistent marker prevents private requests; a browser mutex prevents a
 * peer from clearing the marker while a callback is still exchanging tokens.
 * If the browser cannot provide the mutex, do not adopt callback credentials.
 */
export async function runExclusiveRecovery<T>(
 locks:Pick<LockManager,'request'>|undefined,key:string,action:()=>Promise<T>
):Promise<T>{
 if(!locks)throw Error('This browser cannot safely coordinate account recovery.');
 return locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
  if(!lock)throw Error('Another account recovery operation is in progress.');
  return action();
 });
}
