import test from 'node:test';
import assert from 'node:assert/strict';
import {readSpotifyPlaylist,readSpotifyTrack,readSpotifyPlaybackState,spotifyArtwork,createSpotifyPlaybackApi,createSpotifySkipTracker} from '../preview/src/data/spotify-playback.ts';
const playlist={id:'Abc123',name:'Study playlist',uri:'spotify:playlist:Abc123',images:[{url:'https://i.scdn.co/image/fixture'}]};
const track={id:'Track1',name:'Track',uri:'spotify:track:Track1',artists:[{name:'Artist'}],album:{name:'Album',images:[{url:'https://i.scdn.co/image/fixture'}]},explicit:true};
test('decoders retain provider links, original artwork and explicit attribution metadata only',()=>{
 assert.deepEqual(readSpotifyPlaylist(playlist),{id:'Abc123',name:'Study playlist',uri:playlist.uri,url:'https://open.spotify.com/playlist/Abc123',image:playlist.images[0].url});
 assert.deepEqual(readSpotifyTrack(track),{id:'Track1',name:'Track',artist:'Artist',album:'Album',uri:track.uri,url:'https://open.spotify.com/track/Track1',image:track.album.images[0].url,explicit:true});
 assert.equal(readSpotifyTrack({...track,uri:'spotify:local:artist:album:track'}),null);
 assert.equal(spotifyArtwork([{url:'https://scdn.co.evil.example/a'},{url:'http://i.scdn.co/a'},{url:'javascript:alert(1)'}]),null);
 assert.equal(readSpotifyPlaybackState({paused:false,track_window:{current_track:track}}).track.uri,track.uri);
});
test('playlist pages use only fixed provider endpoints, support current item and older track shapes, and bound results',async()=>{
 const calls=[];let active=true;
 const api=createSpotifyPlaybackApi({access:async()=>({status:'ready',accessToken:'fixture-provider-token'})},async(url,init)=>{
  assert.equal(url.origin,'https://api.spotify.com');assert.equal(new Headers(init.headers).get('authorization'),'Bearer fixture-provider-token');assert.equal(init.redirect,'error');
  calls.push({url,init});
  if(url.pathname==='/v1/me/player/play')return new Response(null,{status:204});
  if(url.pathname==='/v1/me/playlists')return Response.json({items:[playlist],next:url.searchParams.get('offset')==='0'?'https://evil.example/steal':null});
  return Response.json({items:[{item:track},{track:{...track,id:'Track2',uri:'spotify:track:Track2'}},{item:null},{is_local:true,item:track}],next:null});
 },()=>active);
 assert.equal((await api.playlists()).value.length,1);
 assert.equal((await api.tracks('Abc123')).value.length,2);
 assert.deepEqual(await api.play('Abc123','device-id',track.uri),{status:'ready',value:null});
 assert.deepEqual(JSON.parse(calls.at(-1).init.body),{context_uri:playlist.uri,offset:{uri:track.uri}});
 assert.equal((await api.tracks('../bad')).status,'unavailable');
 active=false;assert.equal((await api.playlists()).status,'superseded');
});
test('provider rate limits and permission failures are explicit, not retried',async()=>{
 for(const [code,status] of [[401,'reauthorize'],[403,'forbidden'],[404,'forbidden'],[429,'rate-limited']]){
  let count=0;const api=createSpotifyPlaybackApi({access:async()=>({status:'ready',accessToken:'fixture'})},async()=>{count++;return new Response(null,{status:code});},()=>true);
  assert.equal((await api.playlists()).status,status);assert.equal(count,1);
 }
});
test('local exclusions skip at most once per track transition and have a hard consecutive bound',()=>{
 const tracker=createSpotifySkipTracker(2),excluded=new Set(['a','b','c']);
 assert.equal(tracker.next('a',excluded,true),true);
 assert.equal(tracker.next('a',excluded,true),false);
 assert.equal(tracker.next('b',excluded,true),true);
 assert.equal(tracker.next('c',excluded,true),false);
 assert.equal(tracker.next('d',excluded,true),false);
 assert.equal(tracker.next('a',excluded,true),true);
 assert.equal(tracker.next('b',excluded,false),false);
});
