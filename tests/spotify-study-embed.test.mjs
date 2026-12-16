import test from 'node:test';
import assert from 'node:assert/strict';
import {spotifyEmbedUrl} from '../preview/src/features/planner/spotify-embed-url.ts';
const id='37i9dQZF1DZ06evO3eIivx';
test('official Spotify embeds strip tracking and reject arbitrary hosts and paths',()=>{
 assert.equal(spotifyEmbedUrl('https://open.spotify.com/playlist/'+id+'?si=abc'),'https://open.spotify.com/embed/playlist/'+id);
 assert.equal(spotifyEmbedUrl('https://open.spotify.com/album/'+id),'https://open.spotify.com/embed/album/'+id);
 for(const input of ['https://evil.example/playlist/'+id,'http://open.spotify.com/playlist/'+id,'https://open.spotify.com.evil.example/playlist/'+id,'https://user@open.spotify.com/playlist/'+id,'https://open.spotify.com/artist/'+id,'https://open.spotify.com/playlist/a','javascript:alert(1)'])assert.equal(spotifyEmbedUrl(input),null);
});
