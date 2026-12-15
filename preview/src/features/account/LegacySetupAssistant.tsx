import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {NativeButton} from '../../ui/native-controls';
import sparkyIcon from '../assistant/sparky-icon.png';
import {closetArt} from '../rewards/closet-art';
import wave from '../../../../sprite-files/Waving.png';
import pointDownRight from '../../../../sprite-files/PointingDownAndRight.png';
import celebrate from './setup-assistant-art/celebrate.png';
import thinking from './setup-assistant-art/thinking.png';
import searching from './setup-assistant-art/searching.png';
import studying from './setup-assistant-art/studying.png';
import map from './setup-assistant-art/map.png';
import timeManagement from './setup-assistant-art/timeManagement.png';
import {setupCheckpoint,setupTourPages,type SetupCheckpoint,type SetupTourPath} from './setup-assistant';
import './legacy-setup-assistant.css';

export type {SetupTourPath} from './setup-assistant';

type SetupStep=SetupCheckpoint|'welcome'|'manual-intro'|'manual-wait'|'study-prefs-wait'|'page-tour-offer';
type Step=SetupStep|{page:number};

// Original poses are packaged from the pinned application. The recall icon and
// idle pose are shared with the existing assistant and rewards views.
const art={idle:closetArt.idle,wave,pointDownRight,celebrate,thinking,searching,studying,map,timeManagement};
const timetableTarget='button[aria-label="Add to timetable"]';

type Props={
 snapshot:LegacyStudySnapshot;
 welcomeRequest?:number;
 disabled?:boolean;
 openPhoto:()=>boolean|void;
 openPreferences:()=>boolean|void;
 navigate:(path:SetupTourPath)=>boolean|void;
};

function focusedTarget(){
 return [...document.querySelectorAll<HTMLButtonElement>(timetableTarget)].find(node=>node.getClientRects().length>0&&!node.disabled);
}

function SetupWidget({pose,text,actions,target,dismiss,preferencesWait=false}:{
 pose:keyof typeof art;text:string;actions:ReactNode;target:boolean;dismiss:()=>void;preferencesWait?:boolean;
}){
 const widget=useRef<HTMLElement>(null),firstAction=useRef<HTMLDivElement>(null);
 const [position,setPosition]=useState<CSSProperties|undefined>(undefined);

 useEffect(()=>{firstAction.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});},[text]);
 useLayoutEffect(()=>{
  if(!target){setPosition(undefined);return;}
  let active:HTMLButtonElement|undefined;
  let frame=0;
  function update(){
   const node=widget.current,found=focusedTarget();
   if(active!==found){
    active?.classList.remove('setup-assistant-highlight');
    active=found;
    active?.classList.add('setup-assistant-highlight');
    const bounds=active?.getBoundingClientRect();
    if(bounds&&(bounds.top<0||bounds.bottom>window.innerHeight))active?.scrollIntoView({block:'center',inline:'nearest'});
   }
   if(!found||!node){setPosition(undefined);return;}
   const bounds=found.getBoundingClientRect(),width=node.offsetWidth,height=node.offsetHeight;
   const below=window.innerHeight-bounds.bottom,above=bounds.top,gap=16;
   const top=below>=height+gap||below>=above?Math.max(10,bounds.bottom+gap):Math.min(window.innerHeight-height-10,bounds.top-height-gap);
   const left=Math.max(10,Math.min(bounds.left+bounds.width/2-width/2,window.innerWidth-width-10));
   setPosition(old=>old?.top===top&&old?.left===left?old:{top,left,right:'auto',bottom:'auto'});
  }
  function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(update);}
  const layout=document.querySelector('main')??document.body;
  const observer=new MutationObserver(queue);
  observer.observe(layout,{childList:true,subtree:true});
  const resize=new ResizeObserver(queue);
  if(widget.current)resize.observe(widget.current);
  window.addEventListener('resize',queue);
  window.addEventListener('scroll',queue,{capture:true,passive:true});
  update();
  return()=>{
   active?.classList.remove('setup-assistant-highlight');
   observer.disconnect();
   resize.disconnect();
   cancelAnimationFrame(frame);
   window.removeEventListener('resize',queue);
   window.removeEventListener('scroll',queue,true);
  };
 },[target,text]);

 return <aside ref={widget} aria-label="Sparky setup assistant" className={'setup-assistant-widget'+(preferencesWait?' setup-assistant-prefs-wait':'')} style={position}>
  <div className="setup-assistant-bubble">
   <NativeButton unstyled type="button" className="setup-assistant-dismiss" aria-label="Dismiss" onClick={dismiss}>×</NativeButton>
   <div role="status">{text}</div>
   <div ref={firstAction} className="setup-assistant-actions">{actions}</div>
  </div>
  <img className="setup-assistant-mascot" src={art[pose]} alt="Study buddy"/>
 </aside>;
}

function Action({children,onClick,disabled=false}:{children:ReactNode;onClick:()=>void;disabled?:boolean}){
 return <NativeButton unstyled type="button" className="button primary" disabled={disabled} onClick={onClick}>{children}</NativeButton>;
}

export function LegacySetupAssistant({snapshot,welcomeRequest=0,disabled=false,openPhoto,openPreferences,navigate}:Props){
 const checkpoint=setupCheckpoint(snapshot),firstName=typeof snapshot.settings.firstName==='string'&&snapshot.settings.firstName.trim()||'there';
 const [step,setStep]=useState<Step|null>(welcomeRequest>0?'welcome':null);
 const receivedWelcome=useRef(welcomeRequest);
 const recall=useRef<HTMLButtonElement>(null),returnFocus=useRef(false);
 useEffect(()=>{
  if(welcomeRequest===receivedWelcome.current)return;
  receivedWelcome.current=welcomeRequest;
  if(welcomeRequest>0)setStep('welcome');
 },[welcomeRequest]);
 useEffect(()=>{
  if(step!==null||!returnFocus.current)return;
  returnFocus.current=false;
  recall.current?.focus({preventScroll:true});
 },[step]);
 function dismiss(){
  returnFocus.current=true;
  setStep(null);
 }
 function page(index:number){
  const next=setupTourPages[index];
  if(!next){dismiss();return;}
  if(navigate(next.path)!==false)setStep({page:index});
 }
 if(step===null)return checkpoint==='setup-good'?null:<NativeButton unstyled ref={recall} className="setup-assistant-recall" type="button" title="Bring Sparky back" disabled={disabled} onClick={()=>setStep(checkpoint)}>
  <img src={sparkyIcon} alt=""/>Need Sparky?
 </NativeButton>;
 let pose:keyof typeof art,text:string,actions:ReactNode,target=false;
 if(typeof step==='object'){
  const current=setupTourPages[step.page];
  if(!current)return null;
  pose=current.pose;
  text=current.text;
  target=current.path==='/timetable';
  actions=<Action disabled={disabled} onClick={()=>page(step.page+1)}>{step.page===setupTourPages.length-1?'All done!':'Next →'}</Action>;
 }else switch(step){
  case 'welcome':
   pose='wave';
   text='Hi '+firstName+"! I'll help you get your timetable set up. Do you have a photo of it, or would you rather build it by hand?";
   actions=<><Action disabled={disabled} onClick={()=>{if(openPhoto()!==false)setStep(null);}}>📷 I have a photo</Action>
    <Action onClick={()=>setStep('manual-intro')}>✎ I'll do it by hand</Action></>;
   break;
  case 'manual-intro':
   pose='pointDownRight';
   text="See the ＋ button? Tap it to add a class, activity, sleep block, meal, or study session — just a name, whether it's at school, and which days/times it happens.";
   target=true;
   actions=<Action onClick={()=>setStep('manual-wait')}>Okay →</Action>;
   break;
  case 'manual-wait':
   pose='studying';
   text="Take your time adding things. Tap below once you're done for now and I'll take a look.";
   actions=<Action onClick={()=>setStep(setupCheckpoint(snapshot))}>I'm done for now</Action>;
   break;
  case 'need-classes':
   pose='pointDownRight';
   text="I don't see any classes yet — tap the ＋ button whenever you're ready to add your first one.";
   target=true;
   actions=<Action onClick={()=>setStep('manual-wait')}>Okay, I'll add some</Action>;
   break;
  case 'need-sleep':
   pose='thinking';
   text="Nice, your classes are in! I don't see a sleep schedule yet though — that's how I work out your actual free time. Add a Sleep block for when you usually go to bed and wake up.";
   target=true;
   actions=<Action onClick={()=>setStep('manual-wait')}>Okay, I'll add that</Action>;
   break;
  case 'setup-good':
   pose='celebrate';
   text="This is looking great! Want to set your study preferences now — how much you'd like to study, when you focus best, that sort of thing?";
   actions=<><Action disabled={disabled} onClick={()=>{if(openPreferences()!==false)setStep('study-prefs-wait');}}>Yes, let's do it</Action>
    <Action onClick={()=>setStep('page-tour-offer')}>Maybe later</Action></>;
   break;
  case 'study-prefs-wait':
   pose='idle';
   text="Take your time — tap below once you've saved your preferences.";
   actions=<Action onClick={()=>setStep('page-tour-offer')}>Done</Action>;
   break;
  case 'page-tour-offer':
   pose='map';
   text='Last thing — want a quick tour of the different pages?';
   actions=<><Action disabled={disabled} onClick={()=>page(0)}>Sure, show me</Action><Action onClick={dismiss}>I'm good, thanks</Action></>;
   break;
 }
 return <SetupWidget pose={pose} text={text} actions={actions} target={target} dismiss={dismiss} preferencesWait={step==='study-prefs-wait'}/>;
}
