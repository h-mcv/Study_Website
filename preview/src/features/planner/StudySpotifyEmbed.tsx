import {useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {spotifyEmbedUrl} from './spotify-embed-url';
export function StudySpotifyEmbed({value,onChange}:{value:string;onChange:(url:string)=>void}){
 const [input,setInput]=useState(''),[error,setError]=useState('');
 function load(){const url=spotifyEmbedUrl(input);if(!url){setError('Paste a Spotify playlist, album or track link.');return;}onChange(url);setError('');setInput('');}
 return <div className="study-spotify-embed sl-stack">
  <p>Use a Spotify playlist, album or track in this session. Spotify controls playback and may limit playback to previews.</p>
  {value&&<><iframe src={value} title="Spotify embedded player" width="100%" height="352" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen loading="lazy"/><div className="row"><NativeButton unstyled type="button" className="button ghost" onClick={()=>onChange('')}>Remove player</NativeButton><a className="button ghost" href={value.replace('/embed/','/')} target="_blank" rel="noreferrer">Open playlist in Spotify ↗</a></div></>}
  <form onSubmit={e=>{e.preventDefault();load();}}><label>Spotify link<NativeInput type="url" value={input} placeholder="https://open.spotify.com/playlist/…" maxLength={500} onChange={e=>{setInput(e.currentTarget.value);setError('');}}/></label><NativeButton unstyled type="submit" className="button primary" disabled={!input.trim()}>{value?'Change player':'Load Spotify player'}</NativeButton></form>
  {error&&<p role="status">{error}</p>}
  <a className="button ghost" href="https://open.spotify.com/" target="_blank" rel="noreferrer">Open Spotify ↗</a>
 </div>;
}
