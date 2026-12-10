import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpotifyBrowserPlayer} from '../preview/src/data/spotify-browser-player.ts';
function fixture(){
 let active=true,player,tokenCalls=0,commands=[];
 class FakePlayer{
  constructor(options){this.options=options;this.listeners=new Map();player=this;}
  addListener(name,fn){this.listeners.set(name,fn);return true;}
  removeListener(name,fn){assert.equal(this.listeners.get(name),fn);this.listeners.delete(name);return true;}
  async connect(){this.emit('ready',{device_id:'fixture-device'});return true;}
  disconnect(){commands.push('disconnect');}
  async activateElement(){commands.push('activate');}
  async togglePlay(){commands.push('toggle');}
  async nextTrack(){commands.push('next');}
  async previousTrack(){commands.push('previous');}
  async setVolume(value){commands.push(value);}
  emit(name,data){this.listeners.get(name)?.(data);}
 }
 const events=[];
 const browser=createSpotifyBrowserPlayer({Player:FakePlayer},{access:async()=>{tokenCalls++;return {status:'ready',accessToken:'fixture-provider-token'};}},()=>active,event=>events.push(event));
 return {browser,events,commands,player:()=>player,tokenCalls:()=>tokenCalls,leave:()=>active=false};
}
test('browser player uses confirmed device, verified token requests and SDK commands',async()=>{
 const env=fixture();
 assert.equal(await env.browser.start(),true);
 assert.equal(env.browser.device(),'fixture-device');
 assert.deepEqual(env.events,[{kind:'ready',deviceId:'fixture-device'}]);
 const token=await new Promise(resolve=>env.player().options.getOAuthToken(resolve));assert.equal(token,'fixture-provider-token');
 await env.browser.activate();assert.equal(await env.browser.toggle(),true);assert.equal(await env.browser.previous(),true);assert.equal(await env.browser.next(),true);assert.equal(await env.browser.volume(75),true);assert.equal(await env.browser.volume(101),false);
 assert.deepEqual(env.commands,['activate','toggle','previous','next',.75]);
 env.player().emit('not_ready',{});assert.equal(env.browser.device(),null);assert.equal(await env.browser.next(),false);
 env.browser.close();assert.equal(env.player().listeners.size,0);assert.equal(env.commands.at(-1),'disconnect');
});
test('account loss prevents SDK commands, state publication and callback token delivery',async()=>{
 const env=fixture();await env.browser.start();env.leave();
 env.player().emit('player_state_changed',{paused:false,track_window:{}});
 assert.equal(env.events.length,1);assert.equal(await env.browser.next(),false);
 let delivered=false;env.player().options.getOAuthToken(()=>delivered=true);await Promise.resolve();await Promise.resolve();
 assert.equal(delivered,false);env.browser.close();assert.equal(env.commands.at(-1),'disconnect');
});
test('provider account failure tears down browser device instead of retrying automatically',async()=>{
 const env=fixture();await env.browser.start();env.player().emit('account_error',{message:'provider error'});
 assert.equal(env.browser.device(),null);assert.equal(env.events.at(-1).kind,'error');assert.equal(env.player().listeners.size,0);assert.equal(await env.browser.toggle(),false);env.browser.close();
});
