import {authoriseGoogle,googleClientId,loadGoogle} from './google-integrations';
const apiKey=String(import.meta.env?.VITE_GOOGLE_PICKER_API_KEY??'').trim();
const projectNumber=String(import.meta.env?.VITE_GOOGLE_PROJECT_NUMBER??'').trim();
export const googleDriveConfigured=Boolean(googleClientId&&apiKey&&/^\d+$/.test(projectNumber));
type Picked={action?:string;docs?:{id?:string;name?:string;mimeType?:string}[]};
type Builder={addView(view:unknown):Builder;setOAuthToken(token:string):Builder;setDeveloperKey(key:string):Builder;setAppId(id:string):Builder;setOrigin(origin:string):Builder;setCallback(callback:(data:Picked)=>void):Builder;build():{setVisible(value:boolean):void}};
type Picker={PickerBuilder:new()=>Builder;DocsView:new()=>{setMimeTypes(types:string):unknown};Action:{PICKED:string;CANCEL:string}};
type Gapi={load:(name:string,config:{callback:()=>void;onerror:()=>void;timeout:number;ontimeout:()=>void})=>void};
const globals=()=>window as Window&{gapi?:Gapi;google?:{picker?:Picker}};
let loading:Promise<void>|undefined;
export function loadDrivePicker(){
 if(!googleDriveConfigured)return Promise.reject(Error('Google Drive is not configured.'));
 if(!loading)loading=Promise.all([loadGoogle(),new Promise<void>((resolve,reject)=>{
  function initialise(){const gapi=globals().gapi;if(!gapi){reject(Error('Google Picker failed to load.'));return;}gapi.load('picker',{callback:()=>resolve(),onerror:()=>reject(Error('Google Picker unavailable.')),timeout:15000,ontimeout:()=>reject(Error('Google Picker timed out.'))});}
  if(globals().google?.picker){resolve();return;}
  if(globals().gapi){initialise();return;}
  const script=document.createElement('script');script.src='https://apis.google.com/js/api.js';script.async=true;script.onload=initialise;script.onerror=()=>{script.remove();reject(Error('Google Picker failed to load.'));};document.head.append(script);
 })]).then(()=>{}).catch(error=>{loading=undefined;throw error;});
 return loading;
}
const allowed=['application/pdf','image/jpeg','image/png','image/webp','application/vnd.google-apps.document','application/vnd.google-apps.presentation'];
export async function chooseDriveFile(isCurrent:()=>boolean):Promise<File|null>{
 const token=await authoriseGoogle('drive');
 if(!isCurrent())return null;
 const picker=globals().google?.picker;if(!picker)throw Error('Google Picker is not ready.');
 const picked=await new Promise<NonNullable<Picked['docs']>[number]|null>(resolve=>{
  const view=new picker.DocsView();view.setMimeTypes(allowed.join(','));
  new picker.PickerBuilder().addView(view).setOAuthToken(token).setDeveloperKey(apiKey).setAppId(projectNumber).setOrigin(location.origin).setCallback(data=>{
   if(data.action===picker.Action.PICKED)resolve(data.docs?.[0]??null);
   else if(data.action===picker.Action.CANCEL)resolve(null);
  }).build().setVisible(true);
 });
 if(!picked||!isCurrent())return null;
 if(!picked.id||!picked.mimeType||!allowed.includes(picked.mimeType))throw Error('Choose a PDF, image, Google Doc or Google Slides presentation.');
 const id=encodeURIComponent(picked.id);
 const convert=picked.mimeType.startsWith('application/vnd.google-apps.');
 const url='https://www.googleapis.com/drive/v3/files/'+id+(convert?'/export?mimeType=application%2Fpdf':'?alt=media');
 const response=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Google could not download this file. Check its permissions and export size.');
 const max=16*1024*1024;
 if(Number(response.headers.get('content-length'))>max)throw Error('Choose a file up to 16 MB.');
 const reader=response.body?.getReader();
 if(!reader)throw Error('The selected file could not be read.');
 const parts:Uint8Array<ArrayBuffer>[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(!isCurrent())return null;if(!value)continue;total+=value.byteLength;if(total>max)throw Error('Choose a file up to 16 MB.');parts.push(new Uint8Array(value));}}
 finally{await reader.cancel().catch(()=>{});}
 const type=convert?'application/pdf':picked.mimeType;
 const name=(picked.name||'Google Drive file').slice(0,200)+(convert?'.pdf':'');
 return total&&isCurrent()?new File(parts,name,{type}):null;
}
