/** Accept only canonical Spotify media paths. Never embed arbitrary URLs,
 * credentials, query strings, tracking parameters or third-party frames. */
export function spotifyEmbedUrl(input:string):string|null{
 if(typeof input!=='string'||input.length>500)return null;
 try{const u=new URL(input.trim());if(u.origin!=='https://open.spotify.com'||u.username||u.password)return null;
 const match=/^\/(playlist|album|track)\/([A-Za-z0-9]{22})\/?$/.exec(u.pathname);
 return match?'https://open.spotify.com/embed/'+match[1]+'/'+match[2]:null;
 }catch{return null;}
}
