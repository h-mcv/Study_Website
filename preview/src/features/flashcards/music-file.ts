export type Recording = { audioPath: string; audioName: string; durationSeconds: number };
export type UploadRecording = (file: File, duration: number) => Promise<Recording | null>;

export function isOwnedRecording(path: string, owner: string) {
  const segments = path.split('/');
  return segments.length === 2 && segments[0] === owner && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}\.mp3$/i.test(segments[1] ?? '');
}

export async function inspectMp3(file: File) {
  if (!/\.mp3$/i.test(file.name) || file.size < 4 || file.size > 26_214_400) return null;
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const tag = bytes[0] === 73 && bytes[1] === 68 && bytes[2] === 51;
  const frame = bytes[0] === 255 && ((bytes[1] ?? 0) & 224) === 224 && ((bytes[1] ?? 0) & 6) === 2;
  if (!tag && !frame) return null;
  const url = URL.createObjectURL(file);
  const audio = new Audio();
  try {
    return await new Promise<number | null>(resolve => {
      const finish = (duration: number | null) => {
        window.clearTimeout(timeout);
        audio.onloadedmetadata = null;
        audio.onerror = null;
        resolve(duration);
      };
      const timeout = window.setTimeout(() => finish(null), 8000);
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null);
      audio.onerror = () => finish(null);
      audio.src = url;
    });
  } finally { URL.revokeObjectURL(url); }
}
