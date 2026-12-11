import {isRecord} from './legacy-snapshot.ts';

export const spotifyClientId='3077d4b8c7f74fb4a7c3f8680dd36a8a';
export const spotifyScopes=['streaming','user-read-email','user-read-private','user-read-playback-state','user-modify-playback-state','playlist-read-private','playlist-read-collaborative'] as const;
const origins=['https://studylc.vercel.app','https://studyjc.vercel.app'];
const statePrefix='study-spotify.';
const key='study-react-spotify-pkce-v1';
const maxAge=10*60*1000;
const tokenString=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=8192&&/^[\x21-\x7e]+$/.test(value);
const ownerString=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=128&&/^[A-Za-z0-9-]+$/.test(value);
const revisionString=(value:unknown):value is string=>typeof value==='string'&&value.length<=80&&Number.isFinite(Date.parse(value));
export type SpotifyOAuthStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
type Transaction={owner:string;origin:string;state:string;verifier:string;createdAt:number;revision:string|null};
export type SpotifyReturn={status:'code';code:string;state:string;origin:string}|{status:'denied'|'invalid';state:string;origin:string};
export type SpotifyTokens={accessToken:string;refreshToken:string;expiresAt:number};
const base64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function spotifyRedirect(origin:string):string|null{
 return origins.includes(origin)?origin+'/':null;
}
export function spotifyReleaseEnabled(input:{approved:boolean;production:boolean;origin:string}){
 return input.approved&&input.production&&spotifyRedirect(input.origin)!==null;
}
export function readSpotifyReturn(href:string):SpotifyReturn|null{
 let url:URL;try{url=new URL(href);}catch{return null;}
 const state=url.searchParams.get('state')??'';
 if(!state.startsWith(statePrefix))return null;
 const invalid={status:'invalid' as const,state,origin:url.origin};
 if(!spotifyRedirect(url.origin)||url.pathname!=='/'||url.hash||url.searchParams.getAll('state').length!==1||!/^study-spotify\.[A-Za-z0-9_-]{43}$/.test(state)||
  url.searchParams.has('auth')||url.searchParams.getAll('code').length>1||url.searchParams.getAll('error').length>1||
  [...url.searchParams.keys()].some(k=>!['state','code','error','error_description'].includes(k)))return invalid;
 const code=url.searchParams.get('code'),error=url.searchParams.get('error');
 if(error&&!code)return {status:error==='access_denied'?'denied':'invalid',state,origin:url.origin};
 if(error||!tokenString(code)||code.length>4096)return invalid;
 return {status:'code',code,state,origin:url.origin};
}
export function clearSpotifyReturn(href:string){
 const url=new URL(href);
 for(const field of ['code','state','error','error_description'])url.searchParams.delete(field);
 return url.pathname+url.search+url.hash;
}
function readTransaction(storage:SpotifyOAuthStorage):Transaction|null{
 try{
  const raw=storage.getItem(key);if(!raw||raw.length>2048)return null;
  const value:unknown=JSON.parse(raw);
  if(!isRecord(value)||!ownerString(value.owner)||typeof value.origin!=='string'||!spotifyRedirect(value.origin)||typeof value.state!=='string'||!/^study-spotify\.[A-Za-z0-9_-]{43}$/.test(value.state)||typeof value.verifier!=='string'||!(/^[A-Za-z0-9_-]{86}$/).test(value.verifier)||typeof value.createdAt!=='number'||!Number.isSafeInteger(value.createdAt)||value.revision!==null&&!revisionString(value.revision))return null;
  return {owner:value.owner,origin:value.origin,state:value.state,verifier:value.verifier,createdAt:value.createdAt,revision:value.revision};
 }catch{return null;}
}
/** A tab-local, one-use transaction binds the provider return to the exact
 * initiating study owner, origin and observed saved connection revision. */
export async function beginSpotifyAuthorization(storage:SpotifyOAuthStorage,input:{owner:string;origin:string;revision:string|null;now:number;current:()=>boolean},cryptoPort:Pick<Crypto,'getRandomValues'|'subtle'>=crypto){
 const redirect=spotifyRedirect(input.origin);
 if(!redirect||!ownerString(input.owner)||!Number.isSafeInteger(input.now)||input.revision!==null&&!revisionString(input.revision)||!input.current())throw Error('Spotify authorization unavailable.');
 const verifier=base64url(cryptoPort.getRandomValues(new Uint8Array(64)));
 const state=statePrefix+base64url(cryptoPort.getRandomValues(new Uint8Array(32)));
 const challenge=base64url(new Uint8Array(await cryptoPort.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 if(!input.current())throw Error('Study account changed.');
 const transaction:Transaction={owner:input.owner,origin:input.origin,revision:input.revision,state,verifier,createdAt:input.now};
 const encoded=JSON.stringify(transaction);
 storage.setItem(key,encoded);
 if(storage.getItem(key)!==encoded)throw Error('Authorization could not be saved in this tab.');
 const url=new URL('https://accounts.spotify.com/authorize');
 url.search=new URLSearchParams({client_id:spotifyClientId,response_type:'code',redirect_uri:redirect,scope:spotifyScopes.join(' '),code_challenge_method:'S256',code_challenge:challenge,state}).toString();
 return url.href;
}
export function consumeSpotifyAuthorization(storage:SpotifyOAuthStorage,returned:SpotifyReturn,input:{owner:string;origin:string;now:number}){
 const transaction=readTransaction(storage);
 if(!transaction||transaction.state!==returned.state)return null;
 try{storage.removeItem(key);if(storage.getItem(key)!==null)return null;}catch{return null;}
 if(returned.status!=='code'||transaction.owner!==input.owner||transaction.origin!==input.origin||returned.origin!==input.origin||input.now<transaction.createdAt||input.now-transaction.createdAt>maxAge)return null;
 const redirect=spotifyRedirect(transaction.origin);if(!redirect)return null;
 return {revision:transaction.revision,body:new URLSearchParams({grant_type:'authorization_code',code:returned.code,redirect_uri:redirect,client_id:spotifyClientId,code_verifier:transaction.verifier})};
}
export function decodeSpotifyTokens(value:unknown,now:number,existingRefresh?:string):SpotifyTokens|null{
 if(!isRecord(value)||!tokenString(value.access_token)||typeof value.token_type!=='string'||value.token_type.toLowerCase()!=='bearer'||typeof value.expires_in!=='number'||!Number.isSafeInteger(value.expires_in)||value.expires_in<1||value.expires_in>86400||!Number.isSafeInteger(now))return null;
 const refresh=value.refresh_token===undefined?existingRefresh:value.refresh_token;
 if(!tokenString(refresh))return null;
 // Spotify may omit scope on refresh. If supplied, reject insufficient scope
 // rather than allowing a deceptively connected, unusable browser player.
 if(value.scope!==undefined&&(typeof value.scope!=='string'||!spotifyScopes.every(s=>String(value.scope).split(/\s+/).includes(s))))return null;
 return {accessToken:value.access_token,refreshToken:refresh,expiresAt:now+value.expires_in*1000};
}
export function spotifyRefreshBody(refreshToken:string){
 if(!tokenString(refreshToken))throw Error('Spotify connection needs reauthorization.');
 return new URLSearchParams({grant_type:'refresh_token',refresh_token:refreshToken,client_id:spotifyClientId});
}
