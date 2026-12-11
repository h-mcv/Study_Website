import {isRecord} from './legacy-snapshot.ts';
import {readSpotifyPlaybackState,type SpotifyPlaybackState} from './spotify-playback.ts';
import type {SpotifyConnection} from './spotify-connection.ts';

type Listener=(value:unknown)=>void;
type PlayerOptions={name:string;getOAuthToken:(callback:(token:string)=>void)=>void;volume:number};
export type SpotifySdkPlayer={
 addListener(event:string,listener:Listener):boolean;
 removeListener(event:string,listener:Listener):boolean;
 connect():Promise<boolean>;
 disconnect():void;
 activateElement():Promise<void>;
 togglePlay():Promise<void>;
 nextTrack():Promise<void>;
 previousTrack():Promise<void>;
 setVolume(volume:number):Promise<void>;
};
export type SpotifySdk={Player:new(options:PlayerOptions)=>SpotifySdkPlayer};
type SpotifyWindow=Window&{Spotify?:SpotifySdk;onSpotifyWebPlaybackSDKReady?:()=>void};
let loading:Promise<SpotifySdk>|null=null;
export function loadSpotifySdk():Promise<SpotifySdk>{
 const browser=window as SpotifyWindow;
 if(browser.Spotify?.Player)return Promise.resolve(browser.Spotify);
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script'),previous=browser.onSpotifyWebPlaybackSDKReady;
  let settled=false;
  const cleanup=()=>{clearTimeout(timer);script.removeEventListener('error',fail);if(browser.onSpotifyWebPlaybackSDKReady===ready){if(previous)browser.onSpotifyWebPlaybackSDKReady=previous;else delete browser.onSpotifyWebPlaybackSDKReady;}};
  function fail(){if(settled)return;settled=true;cleanup();script.remove();reject(Error('Spotify browser player could not load.'));}
  function ready(){if(settled)return;if(!browser.Spotify?.Player){fail();return;}settled=true;cleanup();resolve(browser.Spotify);}
  const timer=window.setTimeout(fail,20000);
  browser.onSpotifyWebPlaybackSDKReady=ready;
  script.src='https://sdk.scdn.co/spotify-player.js';
  script.async=true;script.referrerPolicy='no-referrer';
  script.addEventListener('error',fail);
  document.head.append(script);
 });
 void loading.catch(()=>{loading=null;});
 return loading;
}
export type BrowserPlayerEvent=
 |{kind:'ready';deviceId:string}
 |{kind:'state';state:SpotifyPlaybackState|null}
 |{kind:'offline'}
 |{kind:'error';message:string};
export function createSpotifyBrowserPlayer(sdk:SpotifySdk,connection:Pick<SpotifyConnection,'access'>,current:()=>boolean,update:(event:BrowserPlayerEvent)=>void,name='StudyLC study music'){
 let player:SpotifySdkPlayer|null=null,device:string|null=null,closed=false,starting=false;
 const listeners=new Map<string,Listener>();
 let readyTimer:ReturnType<typeof setTimeout>|null=null;
 const valid=()=>!closed&&current();
 const emit=(event:BrowserPlayerEvent)=>{if(valid())update(event);};
 const clearReadyTimer=()=>{if(readyTimer!==null){clearTimeout(readyTimer);readyTimer=null;}};
 function stop(){
  clearReadyTimer();device=null;
  const old=player;player=null;
  if(old){for(const [event,listener] of listeners)old.removeListener(event,listener);try{old.disconnect();}catch{/* Already disconnected. */}}
  listeners.clear();
 }
 function error(message:string){stop();emit({kind:'error',message});}
 function close(){closed=true;stop();}
 function add(event:string,listener:Listener){
  const guarded:Listener=value=>{if(valid()&&player)listener(value);};
  listeners.set(event,guarded);player?.addListener(event,guarded);
 }
 async function start(){
  if(!valid()||player||starting)return false;
  starting=true;
  try{
   player=new sdk.Player({name,getOAuthToken:callback=>{
    void connection.access().then(result=>{
     if(!valid()||!player)return;
     if(result.status==='ready')callback(result.accessToken);
     else error('Spotify authorization needs to be checked again.');
    }).catch(()=>{if(valid())error('Spotify authorization is unavailable.');});
   },volume:.5});
   add('ready',value=>{
    if(!isRecord(value)||typeof value.device_id!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(value.device_id)){error('Spotify returned an invalid browser device.');return;}
    clearReadyTimer();device=value.device_id;emit({kind:'ready',deviceId:device});
   });
   add('not_ready',()=>{device=null;emit({kind:'offline'});});
   add('player_state_changed',value=>emit({kind:'state',state:readSpotifyPlaybackState(value)}));
   add('initialization_error',()=>error('Spotify browser playback is unavailable on this device.'));
   add('authentication_error',()=>error('Spotify authorization needs to be renewed.'));
   add('account_error',()=>error('Spotify Premium and approved app access are required.'));
   add('playback_error',()=>emit({kind:'error',message:'Spotify could not play this item. Try another item.'}));
   add('autoplay_failed',()=>emit({kind:'error',message:'The browser blocked playback. Select Play again.'}));
   const thisPlayer=player;
   readyTimer=setTimeout(()=>{if(valid()&&player===thisPlayer&&!device)error('Spotify did not make this browser available for playback.');},20000);
   const connected=await thisPlayer.connect();
   if(!valid()||player!==thisPlayer){if(player===thisPlayer)stop();return false;}
   if(!connected){error('Spotify could not connect this browser.');return false;}
   return true;
  }catch{if(valid())error('Spotify browser player could not start.');return false;}
  finally{starting=false;}
 }
 async function command(action:(player:SpotifySdkPlayer)=>Promise<void>){
  const target=player;
  if(!valid()||!target||!device)return false;
  try{
   const access=await connection.access();
   if(!valid()||player!==target||!device||access.status!=='ready')return false;
   await action(target);return valid()&&player===target;
  }catch{return false;}
 }
 return {
  start,close,
  device:()=>valid()?device:null,
  activate:()=>valid()&&player&&device?player.activateElement():Promise.reject(Error('Browser player is not ready.')),
  toggle:()=>command(target=>target.togglePlay()),
  next:()=>command(target=>target.nextTrack()),
  previous:()=>command(target=>target.previousTrack()),
  volume:(value:number)=>Number.isFinite(value)&&value>=0&&value<=100?command(target=>target.setVolume(value/100)):Promise.resolve(false)
 };
}
export type SpotifyBrowserPlayer=ReturnType<typeof createSpotifyBrowserPlayer>;
