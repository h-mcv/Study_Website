import {useEffect,useRef,type FormEvent,type ReactNode} from 'react';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {TimetableDateField} from '../planner/TimetablePickers';
import {onboardingSchools,type OnboardingDraft} from './account-setup';
import {yearGroups} from './account-profile';
import './legacy-onboarding.css';
import '../planner/legacy-timetable.css';

type DraftField=keyof Omit<OnboardingDraft,'subjects'>;
type Props={
 draft:OnboardingDraft;
 step:number;
 disabled:boolean;
 dirty:boolean;
 busy:boolean;
 submit:(event:FormEvent<HTMLFormElement>)=>void;
 patch:(key:DraftField,value:string)=>void;
 skipBirthday:()=>void;
 discard:()=>void;
 notices:ReactNode;
 googleImport?:ReactNode;
};

function Choices({current,select,choices,label,school=false}:{
 current:string;select:(value:string)=>void;choices:ReadonlyArray<{id:string;name:string}>;label:string;school?:boolean;
}){
 return <div role="group" aria-label={label} className={'onboarding-choices'+(school?' onboarding-school-choices':'')}>
  {choices.map(({id,name})=><NativeButton unstyled type="button" className="onboarding-choice" key={id} aria-pressed={current===id} onClick={()=>select(id)}>{name}</NativeButton>)}
 </div>;
}

export function LegacyOnboardingDialog({draft,step,disabled,dirty,busy,submit,patch,skipBirthday,discard,notices,googleImport}:Props){
 const title='Welcome · Step '+step+' of 6',heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(step>1)heading.current?.focus({preventScroll:true});},[step]);
 const school=onboardingSchools.find(option=>option.id===draft.schoolId);
 const hasPeriods=school?.id==='st-andrews-college';
 const prompt=step===1?"Let's get you set up.":step===2?"When's your birthday"+(draft.firstName.trim()?', '+draft.firstName.trim():'')+'?':
  step===3?'What year are you in?':step===4?'What school are you at?':step===5?'When does this school year run?':"Last step — let's build your timetable.";
 const mark=['✦','🎂','🎓','🏫','🗓️','📚'][step-1];
 return <LegacyDialog label={title} close={()=>{}}>
  <section className="legacy-onboarding-section" aria-label="Guided account setup">
   <header className="legacy-onboarding-head"><h2>{title}</h2></header>
   <form onSubmit={submit} className="legacy-onboarding-form">
    <div className="legacy-onboarding-body">
     <fieldset disabled={disabled} key={step}>
      <div className="brand-mark" aria-hidden="true">{mark}</div>
      <h2 tabIndex={-1} ref={heading}>{prompt}</h2>
      {step===1&&<>
       <p>First, what should we call you?</p>
       <div className="tt-form-grid">
        <label className="tt-field">First name<NativeInput value={draft.firstName} onChange={event=>patch('firstName',event.currentTarget.value)}
         maxLength={160} placeholder="First name" autoComplete="given-name" autoFocus required/></label>
        <label className="tt-field">Last name<NativeInput value={draft.lastName} onChange={event=>patch('lastName',event.currentTarget.value)}
         maxLength={160} placeholder="Last name" autoComplete="family-name"/></label>
       </div>
      </>}
      {step===2&&<>
       <p>Optional for now — handy for a birthday shout-out later, and maybe to keep study light that day.</p>
       <TimetableDateField label="Date of birth" value={draft.dob} onChange={next=>patch('dob',next)}/>
      </>}
      {step===3&&<Choices label="School year" current={draft.yearGroup} select={value=>patch('yearGroup',value)}
       choices={yearGroups.map(id=>({id,name:id+' Year'}))}/>}
      {step===4&&<>
       <p>Pick your school and we'll set up its period times and study/activity blocks for you. Not listed? Pick Other and build your timetable by hand.</p>
       <Choices label="School" current={draft.schoolId} select={value=>patch('schoolId',value)} choices={onboardingSchools} school/>
      </>}
      {step===5&&<>
       <p>Your timetable only applies between these dates — so next year nothing needs deleting, the app will just know this school year has ended.</p>
       <div className="tt-form-grid"><TimetableDateField label="Term starts" value={draft.termStart} onChange={next=>patch('termStart',next)}/>
        <TimetableDateField label="Term ends" value={draft.termEnd} onChange={next=>patch('termEnd',next)}/></div>
      </>}
      {step===6&&<p>{hasPeriods?"I'll take you through "+school.name+"'s periods so you can quickly set up your classes and school blocks.":
       "I'll take you to your Timetable page, where an assistant will help you set everything up — whether you've got a photo of your timetable or want to build it by hand."}</p>}
      {googleImport}
     </fieldset>
     {notices}
    </div>
    <footer className="legacy-onboarding-foot">
     {dirty&&<NativeButton unstyled type="button" className="button ghost legacy-onboarding-discard" disabled={busy} onClick={discard}>Discard unfinished setup</NativeButton>}
     {step===2&&<NativeButton unstyled type="button" className="button ghost" disabled={disabled} onClick={skipBirthday}>Skip</NativeButton>}
     <NativeButton unstyled type="submit" className="button primary" disabled={disabled}>{busy?'Saving…':step===6?"Let's go →":'Continue →'}</NativeButton>
    </footer>
   </form>
  </section>
 </LegacyDialog>;
}
