import { createRoot } from 'react-dom/client';
import { type SupabaseClient } from '@supabase/supabase-js';
import { StagingAuthForm, RecoveryPasswordForm } from '../../../preview/src/features/account/StagingAuthForm';

const requests:{kind:string;input:unknown}[]=[];
const respond=(kind:string)=>(input:unknown)=>{
  // Test records are synthetic; do not retain real credentials.
  const safe=typeof input==='object'&&input!==null?Object.fromEntries(Object.entries(input).filter(([key])=>key!=='password')):input;
  requests.push({kind,input:safe});
  return Promise.resolve({data:{session:null},error:null});
};
const client={auth:{signInWithPassword:respond('signin'),signUp:respond('signup'),resend:respond('resend'),resetPasswordForEmail:(email:string,options:unknown)=>respond('recover')({email,options}),signInWithOAuth:respond('oauth')}} as unknown as SupabaseClient;
export const read=()=>structuredClone(requests);
export function mountAuth(container:HTMLElement){
 createRoot(container).render(<StagingAuthForm client={client} mobile={false} onBusy={()=>{}}/>);
}
export function mountRecovery(container:HTMLElement){
 createRoot(container).render(<RecoveryPasswordForm busy={false} changePassword={async password=>{
  requests.push({kind:'update',input:{length:password.length}});
  return 'Recovery update confirmed.';
 }}/>);
}
