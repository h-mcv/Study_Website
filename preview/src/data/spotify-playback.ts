import {isRecord} from './legacy-snapshot.ts';
import type {SpotifyConnection} from './spotify-connection.ts';

export type SpotifyPlaylist={id:string;name:string;uri:string;url:string;image:string|null};
export type SpotifyTrack={id:string;name:string;artist:string;album:string;uri:string;url:string;image:string|null;explicit:boolean};
export type SpotifyPlaybackState={paused:boolean;track:SpotifyTrack|null};
type Failure={status:'unavailable'|'superseded'|'busy'|'disabled'|'reauthorize'|'conflict'|'disconnected'|'rate-limited'|'forbidden'};
type Result<T>={status:'ready';value:T}|Failure;
const id=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9]{1,64}$/.test(value);
const text=(value:unknown,max=500):value is string=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
export function spotifyArtwork(value:unknown){
 if(!Array.isArray(value))return null;
 for(const row of value){
  if(!isRecord(row)||typeof row.url!=='string'||row.url.length>2048)continue;
  try{
   const url=new URL(row.url);
   if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(url.hostname.endsWith('.scdn.co')||url.hostname.endsWith('.spotifycdn.com')||url.hostname.endsWith('.spotifycdn.net')))return url.href;
  }catch{/* Skip an invalid image. */}
 }
 return null;
}
export function readSpotifyPlaylist(value:unknown):SpotifyPlaylist|null{
 if(!isRecord(value)||!id(value.id)||!text(value.name)||value.uri!=='spotify:playlist:'+value.id)return null;
 return {id:value.id,name:value.name,uri:value.uri,url:'https://open.spotify.com/playlist/'+value.id,image:spotifyArtwork(value.images)};
}
export function readSpotifyTrack(value:unknown):SpotifyTrack|null{
 if(!isRecord(value)||!text(value.name)||typeof value.uri!=='string')return null;
 const match=/^spotify:(track|episode):([A-Za-z0-9]{1,64})$/.exec(value.uri);
 if(!match||!match[1]||!match[2]||value.is_local===true||value.is_playable===false)return null;
 const album=isRecord(value.album)?value.album:isRecord(value.show)?value.show:null;
 const artists=Array.isArray(value.artists)?value.artists.flatMap(row=>isRecord(row)&&text(row.name)?[row.name]:[]):[];
 const name=album&&text(album.name)?album.name:'';
 const artist=artists.join(', ').slice(0,1000)||(isRecord(value.show)&&text(value.show.name)?value.show.name:'');
 return {id:match[2],name:value.name,artist,album:name,uri:value.uri,url:'https://open.spotify.com/'+match[1]+'/'+match[2],image:spotifyArtwork(album?.images??value.images),explicit:value.explicit===true};
}
export function readSpotifyPlaybackState(value:unknown):SpotifyPlaybackState|null{
 if(!isRecord(value)||typeof value.paused!=='boolean'||!isRecord(value.track_window))return null;
 return {paused:value.paused,track:readSpotifyTrack(value.track_window.current_track)};
}
export function createSpotifyPlaybackApi(connection:Pick<SpotifyConnection,'access'>,transport:typeof fetch,current:()=>boolean){
 let pending=false;
 async function execute<T>(work:(request:(path:string,init?:RequestInit)=>Promise<unknown>)=>Promise<T>):Promise<Result<T>>{
  if(!current())return {status:'superseded'};
  if(pending)return {status:'busy'};
  pending=true;
  try{
   const access=await connection.access();
   if(!current())return {status:'superseded'};
   if(access.status!=='ready')return {status:access.status};
   const accessToken=access.accessToken;
   async function request(path:string,init:RequestInit={}){
    if(!current()||!path.startsWith('/v1/')||path.startsWith('//'))throw Error('Request unavailable.');
    const url=new URL(path,'https://api.spotify.com');
    if(url.origin!=='https://api.spotify.com')throw Error('Request unavailable.');
    const response=await transport(url,{...init,headers:{authorization:'Bearer '+accessToken,...(init.body?{'content-type':'application/json'}:{})},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    if(!current())throw Error('Account changed.');
    if(response.status===401)throw new Error('reauthorize');
    if(response.status===403||response.status===404)throw new Error('forbidden');
    if(response.status===429)throw new Error('rate-limited');
    if(!response.ok)throw Error('Request unavailable.');
    return response.status===204?null:response.json();
   }
   const result=await work(request);
   return current()?{status:'ready',value:result}:{status:'superseded'};
  }catch(error){
   if(!current())return {status:'superseded'};
   const message=error instanceof Error?error.message:'';
   return {status:message==='reauthorize'||message==='rate-limited'||message==='forbidden'?message:'unavailable'};
  }finally{pending=false;}
 }
 return {
  playlists:()=>execute<SpotifyPlaylist[]>(async request=>{
   const output:SpotifyPlaylist[]=[],seen=new Set<string>();
   for(let page=0;page<4;page++){
    const value=await request('/v1/me/playlists?limit=50&offset='+page*50);
    if(!isRecord(value)||!Array.isArray(value.items)||value.items.length>50)throw Error('Invalid playlist response.');
    for(const raw of value.items){const item=readSpotifyPlaylist(raw);if(item&&!seen.has(item.id)){seen.add(item.id);output.push(item);}}
    if(!value.next||!value.items.length)break;
   }
   return output;
  }),
  tracks:(playlistId:string)=>execute<SpotifyTrack[]>(async request=>{
   if(!id(playlistId))throw Error('Invalid playlist.');
   const output:SpotifyTrack[]=[];
   for(let page=0;page<6;page++){
    const value=await request('/v1/playlists/'+playlistId+'/items?limit=50&offset='+page*50);
    if(!isRecord(value)||!Array.isArray(value.items)||value.items.length>50)throw Error('Invalid playlist response.');
    for(const raw of value.items){if(!isRecord(raw)||raw.is_local===true)continue;const track=readSpotifyTrack(raw.item??raw.track);if(track)output.push(track);}
    if(!value.next||!value.items.length)break;
   }
   return output;
  }),
  play:(playlistId:string,deviceId:string,offset?:string)=>execute<null>(async request=>{
   if(!id(playlistId)||!/^[-A-Za-z0-9_]{1,128}$/.test(deviceId)||offset!==undefined&&!/^spotify:(track|episode):[A-Za-z0-9]{1,64}$/.test(offset))throw Error('Invalid playback request.');
   await request('/v1/me/player/play?'+new URLSearchParams({device_id:deviceId}).toString(),{method:'PUT',body:JSON.stringify({context_uri:'spotify:playlist:'+playlistId,...(offset?{offset:{uri:offset}}:{})})});
   return null;
  })
 };
}
/** Local exclusions do not mutate Spotify playlists. Bound consecutive skips
 * so repeat/shuffle or a playlist with all items excluded cannot spin forever. */
export function createSpotifySkipTracker(maxConsecutive=10){
 let previous:string|null=null,consecutive=0;
 return {
  reset(){previous=null;consecutive=0;},
  next(uri:string|null,excluded:ReadonlySet<string>,playing:boolean){
   if(!uri||!playing||uri===previous)return false;
   previous=uri;
   if(!excluded.has(uri)){consecutive=0;return false;}
   if(consecutive>=maxConsecutive)return false;
   consecutive++;return true;
  }
 };
}
