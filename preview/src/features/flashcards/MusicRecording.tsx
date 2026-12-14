import { NativeButton } from '../../ui/native-controls';
import { useEffect, useRef, useState } from 'react';

export type ReadRecording = (path: string, signal: AbortSignal) => Promise<Blob | null>;

export function MusicRecording({ path, start, end, read,onPlayhead }: { path: string; start: number; end: number | null; read?: ReadRecording;onPlayhead?:(seconds:number)=>void }) {
  const controller = useRef<AbortController | null>(null);
  const objectUrl = useRef('');
  const [url, setUrl] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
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
    <div>
      {url ? <audio controls preload="metadata" src={url} aria-label="Saved recording"
        onLoadedMetadata={event => {
          const player = event.currentTarget;
          if (start >= player.duration) { player.pause(); setFeedback('The saved extract starts outside this recording.'); }
          else if (start > 0) player.currentTime = start;
        }}
        onPlay={event => {
          const player = event.currentTarget;
          if (player.currentTime < start || (end !== null && player.currentTime >= end)) player.currentTime = start;
        }}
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
        : <NativeButton type="button" disabled={loading} onClick={() => void load()}>{loading ? 'Loading recording…' : 'Load recording'}</NativeButton>}
      {feedback && <p role="status">{feedback}</p>}
    </div>
  );
}
