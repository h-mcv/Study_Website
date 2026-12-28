import { useContext, useEffect, useRef, useState, type FormEvent } from 'react';
import { type SupabaseClient } from '@supabase/supabase-js';
import { NativeButton, NativeInput } from '../../ui/native-controls';
import { authReturnUrl, validNewPassword } from './auth-lifecycle';
import {ParityContext} from '../../parity/presentation';

export function StagingAuthForm({client,mobile,onBusy,production=false,beforeSessionChange}:{client:SupabaseClient;mobile:boolean;onBusy:(busy:boolean)=>void;production?:boolean;beforeSessionChange?:()=>boolean}){
 const presentation=useContext(ParityContext);
 const [mode,setMode]=useState<'signin'|'signup'|'forgot'|'resend'>(presentation?.authMode??'signin');
 const requested= presentation?.authMode;
 useEffect(()=>{if(requested){setMode(requested);setMessage('');}},[requested]);
 const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 async function perform(action:()=>Promise<string>){
  if(pending.current)return;
  pending.current=true;setBusy(true);onBusy(true);setMessage('');
  try{setMessage(await action());}catch{setMessage('Account service unavailable. Try again later.');}
  finally{pending.current=false;setBusy(false);onBusy(false);}
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form),address=email.trim();
  const password=String(values.get('password')??''),confirmation=String(values.get('confirm')??'');
  if(mode==='signup'&&!validNewPassword(password,confirmation)){setMessage('Use matching passwords of at least eight characters.');return;}
  if((mode==='signin'||mode==='signup')&&beforeSessionChange&&!beforeSessionChange())return;
  if(mode==='signin'||mode==='signup')form.reset();
  await perform(async()=>{
   if(mode==='signin'){
    const {error}=await client.auth.signInWithPassword({email:address,password});
    return error?'Could not sign in. Check your credentials and email confirmation.':'';
   }
   if(mode==='signup'){
    const {data,error}=await client.auth.signUp({email:address,password,options:{emailRedirectTo:authReturnUrl(window.location.origin,mobile,'signup')}});
    return error?'Account registration could not be completed. Check the email and try again later.':data.session?'':'Check your email for a confirmation link.';
   }
   if(mode==='resend'){
    const {error}=await client.auth.resend({type:'signup',email:address,options:{emailRedirectTo:authReturnUrl(window.location.origin,mobile,'signup')}});
    return error?'Confirmation could not be sent. Try again later.':'If confirmation is needed, check your email.';
   }
   const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo:authReturnUrl(window.location.origin,mobile,'recovery')});
   return error?'The reset request could not be completed. Try again later.':'If the account exists, check your email for a reset link. Open it in this browser.';
  });
 }
 function choose(next:typeof mode){setMode(next);setMessage('');}
 function google(){
  if(beforeSessionChange&&!beforeSessionChange())return;
  void perform(async()=>{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:authReturnUrl(window.location.origin,mobile,'oauth')}});return error?'Google sign-in is unavailable.':'';});
 }
 if(presentation){
  if(!presentation.authVisible)return null;
  const signup=mode==='signup',credentials=mode==='signin'||signup;
  return <div className="parity-landing"><section className="auth-page">
   <div className="brand-mark">✦</div><h1>{signup?'Create your account':mode==='signin'?'Welcome back':mode==='forgot'?'Reset your password':'Resend confirmation'}</h1>
   <p className="small">{signup?'Free — takes less than a minute.':mode==='signin'?'Sign in to pick up where you left off.':'Enter your email address.'}</p>
   {message&&<div className={/^(Check your email|If )/.test(message)?'auth-notice':'auth-error'} role="status">{message}</div>}
   {credentials&&<><NativeButton type="button" className="button" style={{width:'100%'}} disabled={busy} onClick={google}>Continue with Google</NativeButton><div className="auth-divider">or</div></>}
   <form key={mode} onSubmit={submit}>
    <div className="form-grid one">
     <div className="field"><label htmlFor="parity-email">Email</label><NativeInput id="parity-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={event=>setEmail(event.currentTarget.value)} required maxLength={254} disabled={busy}/></div>
     {credentials&&<div className="field"><label htmlFor="parity-password">Password</label><NativeInput id="parity-password" name="password" type="password" autoComplete={signup?'new-password':'current-password'} placeholder={signup?'At least 8 characters':'Your password'} required maxLength={500} disabled={busy}/></div>}
     {signup&&<div className="field"><label htmlFor="parity-confirm">Confirm password</label><NativeInput id="parity-confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={500} disabled={busy}/></div>}
     {mode==='signin'&&<div style={{textAlign:'right'}}><NativeButton type="button" className="auth-inline" disabled={busy} onClick={()=>choose('forgot')}>Forgot password?</NativeButton></div>}
    </div>
    <NativeButton className="button primary" type="submit" style={{width:'100%',marginTop:14}} disabled={busy}>{busy?'Please wait…':signup?'Sign up':mode==='signin'?'Sign in':mode==='forgot'?'Send reset link':'Resend confirmation'}</NativeButton>
   </form>
   <div className="auth-switch">{signup?'Already have an account?':mode==='signin'?"Don't have an account?":''} <NativeButton type="button" disabled={busy} onClick={()=>choose(mode==='signin'?'signup':'signin')}>{mode==='signin'?'Sign up':'Sign in'}</NativeButton></div>
   {mode==='signin'&&<div className="auth-switch"><NativeButton type="button" disabled={busy} onClick={()=>choose('resend')}>Resend confirmation email</NativeButton></div>}
  </section></div>;
 }
 return <div className="planner-form">
  <form key={mode} onSubmit={submit}>
   <label>{production?'Email':'Staging email'}<NativeInput name="email" type="email" autoComplete="username" value={email} onChange={event=>setEmail(event.currentTarget.value)} required maxLength={254} disabled={busy}/></label>
   {(mode==='signin'||mode==='signup')&&<label>{production?'Password':'Staging password'}<NativeInput name="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required maxLength={500} disabled={busy}/></label>}
   {mode==='signup'&&<label>Confirm password<NativeInput name="confirm" type="password" autoComplete="new-password" required maxLength={500} disabled={busy}/></label>}
   <NativeButton type="submit" disabled={busy}>{mode==='signin'?(production?'Sign in':'Sign in to staging'):mode==='signup'?(production?'Create account':'Create staging account'):mode==='forgot'?'Send reset link':'Resend confirmation'}</NativeButton>
  </form>
  <div className="study-actions">
   {mode!=='signin'&&<NativeButton type="button" disabled={busy} onClick={()=>choose('signin')}>Back to sign in</NativeButton>}
   {mode==='signin'&&<><NativeButton type="button" disabled={busy} onClick={()=>choose('signup')}>Sign up</NativeButton>
    <NativeButton type="button" disabled={busy} onClick={()=>choose('forgot')}>Forgot password?</NativeButton>
    <NativeButton type="button" disabled={busy} onClick={()=>choose('resend')}>Resend confirmation email</NativeButton>
    <NativeButton type="button" disabled={busy} onClick={()=>{if(beforeSessionChange&&!beforeSessionChange())return;void perform(async()=>{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:authReturnUrl(window.location.origin,mobile,'oauth')}});return error?'Google sign-in is unavailable.':'';});}}>Continue with Google</NativeButton></>}
  </div>
  {message&&<p role="status">{message}</p>}
 </div>;
}

export function RecoveryPasswordForm({changePassword,busy}:{changePassword:(password:string)=>Promise<string>;busy:boolean}){
 const [message,setMessage]=useState(''),[working,setWorking]=useState(false);
 const pending=useRef(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(pending.current||busy)return;
  const form=event.currentTarget,values=new FormData(form),password=String(values.get('password')??'');
  if(!validNewPassword(password,String(values.get('confirm')??''))){setMessage('Use matching passwords of at least eight characters.');return;}
  form.reset();pending.current=true;setWorking(true);setMessage('');
  try{setMessage(await changePassword(password));}
  finally{pending.current=false;setWorking(false);}
 }
 return <form className="planner-form" onSubmit={submit}><h3>Set a new password</h3>
  <p>Your study data remains locked until the recovery session is finished.</p>
  <label>New password<NativeInput name="password" type="password" autoComplete="new-password" required maxLength={500} disabled={busy||working}/></label>
  <label>Confirm new password<NativeInput name="confirm" type="password" autoComplete="new-password" required maxLength={500} disabled={busy||working}/></label>
  <NativeButton type="submit" disabled={busy||working}>Update password</NativeButton>
  {message&&<p role="status">{message}</p>}
 </form>;
}
