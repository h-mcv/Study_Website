import { NativeButton } from '../../ui/native-controls';
import { useEffect, useRef, useState } from 'react';

export type ReadRecording = (path: string, signal: AbortSignal) => Promise<Blob | null>;

export function MusicRecording({ path, start, end, read,onPlayhead,simple=false,label='Play recording' }: { path: string; start: number; end: number | null; read?: ReadRecording;onPlayhead?:(seconds:number)=>void;simple?:boolean;label?:string }) {
  const controller = useRef<AbortController | null>(null);
  const objectUrl = useRef('');
  const [url, setUrl] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const player=useRef<HTMLAudioElement>(null),autoPlay=useRef(false);
  const [playing,setPlaying]=useState(false);
  function play(audio:HTMLAudioElement){void audio.play().catch(()=>{setPlaying(false);setFeedback('Press play to start the recording.');});}
  useEffect(() => () => {
    controller.current?.abort();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  if (!path) return null;
  if (!read) return <p>Open the owner's account to play the saved recording.</p>;

  async function load() {
    if (!read || loading || objectUrl.current) return;
    const request = new AbortController();
    controller.current?.abort();
    controller.current = request;
    setLoading(true);
    setFeedback('');
    try {
      const file = await read(path, request.signal);
      if (request.signal.aborted) return;
      if (!file || file.type !== 'audio/mpeg' || !file.size || file.size > 26_214_400) {
        setFeedback('This recording is unavailable.');
        return;
      }
      objectUrl.current = URL.createObjectURL(file);
      setUrl(objectUrl.current);
    } catch {
      if (!request.signal.aborted) setFeedback('This recording is unavailable.');
    } finally { if (!request.signal.aborted) setLoading(false); }
  }

  return (
    <div className={simple?'music-player music-player-simple':undefined} data-no-card-swipe={simple||undefined}>
      {simple&&<NativeButton unstyled type="button" className="music-player-button" disabled={loading} aria-label={playing?'Pause recording':label} onClick={()=>{if(player.current){if(player.current.paused){setFeedback('');play(player.current);}else player.current.pause();}else{autoPlay.current=true;void load();}}}>{loading?'Loading…':playing?'Ⅱ Pause':'▶ '+label}</NativeButton>}
      {url ? <audio ref={player} hidden={simple} controls={!simple} preload="metadata" src={url} aria-label="Saved recording"
        onLoadedMetadata={event => {
          const player = event.currentTarget;
          if (start >= player.duration) { player.pause(); setFeedback('The saved extract starts outside this recording.'); }
          else {if(start>0)player.currentTime=start;if(simple&&autoPlay.current){autoPlay.current=false;play(player);}}
        }}
        onPlay={event => {
          const player = event.currentTarget;
          if (player.currentTime < start || (end !== null && player.currentTime >= end)) player.currentTime = start;
          setPlaying(true);
        }}
        onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}
        onSeeking={event => {
          const player = event.currentTarget;
          if (player.currentTime < start) player.currentTime = start;
          if (end !== null && player.currentTime > end) player.currentTime = end;
        }}
        onTimeUpdate={event => {
          const player = event.currentTarget;
          if (end !== null && player.currentTime >= end && !player.paused) player.pause();
          onPlayhead?.(player.currentTime);
        }}
        onError={() => setFeedback('This recording could not be played.')} />
        : simple?null:<NativeButton type="button" disabled={loading} onClick={() => void load()}>{loading ? 'Loading recording…' : 'Load recording'}</NativeButton>}
      {feedback && <p role="status">{feedback}</p>}
    </div>
  );
}
