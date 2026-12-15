export const MAX_LOCAL_AUDIO_BYTES=30*1024*1024;
const types=new Set(['audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/x-wav','audio/wave','audio/vnd.wave','audio/ogg','audio/webm','audio/flac','audio/x-flac']);
const extensions=/\.(mp3|m4a|aac|wav|ogg|oga|webm|flac)$/i;
export const LOCAL_AUDIO_ACCEPT='audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/webm,audio/flac,.mp3,.m4a,.aac,.wav,.ogg,.oga,.webm,.flac';
export function validateLocalAudio(file:{name:string;type:string;size:number}){
 if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_LOCAL_AUDIO_BYTES)return 'Choose a non-empty audio file of at most 30 MB.';
 const type=file.type.toLowerCase();
 if(!types.has(type)&&!((type===''||type==='application/octet-stream')&&extensions.test(file.name)))return 'Choose an MP3, M4A, AAC, WAV, Ogg, WebM or FLAC audio recording.';
 return null;
}
export function audioPracticeMethod(method:string){
 return method==='listening'||method==='music-listening';
}
