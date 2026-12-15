import {GoogleBackgroundPanel} from './GoogleBackgroundPanel';
import {googleProfileDefaults} from './google-background-model';
import type {GoogleBackground} from './use-google-background';
import type {SupabaseClient} from '@supabase/supabase-js';
import {GoogleImportPanel} from './GoogleImportPanel';
import {applyGoogleImport,type GoogleImport} from './google-import';
import { useContext,useEffect,useRef, useState, type FormEvent } from 'react';
import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { finishAccountOnboarding, onboardingSchools, parseSetupSubjects, type OnboardingDraft } from './account-setup.ts';
import { applyAccountProfile, yearGroups } from './account-profile.ts';
import {ParityContext} from '../../parity/presentation';
import {LegacyOnboardingDialog} from './LegacyOnboardingDialog';

function initialDraft(snapshot: LegacyStudySnapshot): OnboardingDraft {
  const value = (key: string) => typeof snapshot.settings[key] === 'string' ? String(snapshot.settings[key]) : '';
  return { firstName: value('firstName'), lastName: value('lastName'), dob: value('dob'),
    yearGroup: value('yearGroup'), schoolId: value('schoolId'), termStart: value('termStart'),
    termEnd: value('termEnd'), subjects: [] };
}

export function GuidedAccountSetup({ snapshot, revision, writer, disabled, onSaved,onPendingChange,googleIdentity,googleBackground }: {
  snapshot: LegacyStudySnapshot; revision: string; writer: Pick<AccountStudyWriter,'commit'>; disabled?: boolean; onSaved: (schoolId:string) => void;onPendingChange?:((pending:boolean)=>void)|undefined; googleIdentity?:{client:SupabaseClient;owner:string}; googleBackground?:GoogleBackground;
}) {
  const parity=!!useContext(ParityContext);
  const [base,setBase] = useState(revision);
  const [draft,setDraft] = useState(()=>initialDraft(snapshot));
  const [step,setStep] = useState(1);
  const [googleDraft,setGoogleDraft]=useState<GoogleImport>({});
  const identityClient=googleIdentity?.client,identityOwner=googleIdentity?.owner;
  useEffect(()=>{
    if(!identityClient||!identityOwner||snapshot.settings.onboarded===true)return;
    let active=true;
    void identityClient.auth.getUser().then(({data,error})=>{
      const user=data.user;if(!active||error||user?.id!==identityOwner||!user.identities?.some(i=>i.provider==='google'))return;
      const metadata=user.identities.find(i=>i.provider==='google')?.identity_data??{};
      const name=(key:string)=>typeof metadata[key]==='string'?metadata[key].trim().slice(0,160):'';
      const first=name('given_name'),last=name('family_name'),full=name('full_name')||name('name');
      setDraft(old=>({...old,firstName:old.firstName||first||full.split(/\s+/)[0]||'',lastName:old.lastName||last||(first?'':full.split(/\s+/).slice(1).join(' '))}));
    }).catch(()=>{});
    return()=>{active=false;};
  },[identityClient,identityOwner,snapshot.settings.onboarded]);
  const prefilled=useRef(new Set<string>());
  useEffect(()=>{
    if(snapshot.settings.onboarded===true||!googleBackground?.enabled)return;
    const available=googleBackground.connections.filter(row=>row.status==='connected'&&!prefilled.current.has(row.generation)&&Object.hasOwn(row.snapshot,'profile'));
    if(!available.length)return;
    for(const row of available)prefilled.current.add(row.generation);
    setDraft(old=>({...old,...googleProfileDefaults(available,{firstName:old.firstName,lastName:old.lastName,dob:old.dob})}));
  },[googleBackground?.connections,googleBackground?.enabled,snapshot.settings.onboarded]);
  const [names,setNames] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [requiresRefresh,setRequiresRefresh] = useState(false);
  const [changed,setChanged]=useState(false);
  const pending = useRef(false);
  const stale = base !== revision;
  const dirty=changed||step>1||!!names||Object.keys(googleDraft).length>0;
  const hasDraft=snapshot.settings.onboarded!==true&&(dirty||busy);
  useEffect(()=>{onPendingChange?.(hasDraft);return()=>onPendingChange?.(false);},[hasDraft,onPendingChange]);
  if (snapshot.settings.onboarded === true) return null;
  const hasSubjects = Array.isArray(snapshot.subjects) && snapshot.subjects.length > 0;
  const patch = (key: keyof Omit<OnboardingDraft,'subjects'>, value: string) => {
    setChanged(true);setDraft(old=>({...old,[key]:value}));
    setMessage('');
  };
  function restart(){setBase(revision);setDraft(initialDraft(snapshot));setStep(1);setNames('');setGoogleDraft({});setMessage('');setChanged(false);setRequiresRefresh(false);}
  function skipBirthday(){patch('dob','');setStep(3);}
  function discard(){const uncertain=requiresRefresh&&!stale;restart();if(uncertain)setRequiresRefresh(true);}
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || disabled || stale || requiresRefresh) return;
    if (step < 6) {
      if (step === 4 && !onboardingSchools.some(school=>school.id===draft.schoolId)) {setMessage('Choose your school.');return;}
      if (step === 5 && (!draft.termStart || !draft.termEnd || draft.termEnd <= draft.termStart)) {
        setMessage('Enter both term dates, with the end after the start.');return;
      }
      const fields = step === 1 ? {firstName:draft.firstName,lastName:draft.lastName}
        : step === 2 ? {dob:draft.dob} : step === 3 ? {yearGroup:draft.yearGroup}
        : step === 5 ? {termStart:draft.termStart,termEnd:draft.termEnd} : {};
      const check=applyAccountProfile(snapshot,fields);
      if ('error' in check) {setMessage(check.error);return;}
      setStep(value=>value+1);setMessage('');return;
    }
    const reviewed={...draft,subjects:hasSubjects?[]:parseSetupSubjects(names)};
    pending.current=true;setBusy(true);setMessage('');
    try {
      const result = await writer.commit(base,current=>{const setup=finishAccountOnboarding(current,reviewed);return 'error' in setup?setup:applyGoogleImport(setup.snapshot,googleDraft);});
      if (result.status==='saved') onSaved(draft.schoolId);
      else {
        setMessage('message' in result?result.message:'The setup could not be confirmed. Refresh account data before reviewing it again.');
        if (result.status!=='rejected') setRequiresRefresh(true);
      }
    } finally {pending.current=false;setBusy(false);}
  }
  function reviewGoogle(review:GoogleImport){
    if(review.profile){
      const check=applyAccountProfile(snapshot,review.profile);
      if('error' in check)return check.error;
      for(const field of ['firstName','lastName','dob'] as const){const value=review.profile[field];if(value!==undefined)patch(field,value);}
    }
    const next={...googleDraft};
    if(review.activities)next.activities=[...next.activities??[],...review.activities].filter((activity,i,all)=>all.findIndex(row=>row.series===activity.series&&row.id===activity.id)===i);
    if(review.subjects)next.subjects=[...new Set([...next.subjects??[],...review.subjects])];
    if(review.reviewedCalendarKeys)next.reviewedCalendarKeys=[...new Set([...next.reviewedCalendarKeys??[],...review.reviewedCalendarKeys])];
    if(review.tasks)next.tasks=[...next.tasks??[],...review.tasks].filter((task,i,all)=>all.findIndex(t=>t.id===task.id)===i);
    if((next.tasks?.length??0)>100||(next.activities?.length??0)>40||(next.subjects?.length??0)>30)return 'Choose fewer pending imports before finishing setup.';
    setGoogleDraft(next);return '';
  }
  const googlePanel=step===1||step===2||step===6?(googleBackground?.enabled?<GoogleBackgroundPanel key={step} background={googleBackground} snapshot={snapshot} stage={step===6?'timetable':'profile'} disabled={!!disabled||busy||stale||requiresRefresh} onImport={reviewGoogle}/>:<GoogleImportPanel key={step} disabled={!!disabled||busy||stale||requiresRefresh} services={step===6?['calendar','classroom','tasks']:['profile']} onImport={reviewGoogle}/>):null;
  const googleSummary=step===6&&Object.keys(googleDraft).length>0?<p className="small">Ready to import: {googleDraft.activities?.length??0} calendar occurrences, {googleDraft.subjects?.length??0} subjects, {googleDraft.tasks?.length??0} tasks. <NativeButton type="button" onClick={()=>setGoogleDraft({})}>Remove pending imports</NativeButton></p>:null;
  const notices=<>
    {message&&<p role="status">{message}</p>}
    {requiresRefresh&&!stale&&<p className="sl-help">Refresh verified account data before trying setup again.</p>}
    {stale&&<><p role="status">Account data changed. Review the latest account information before continuing.</p><NativeButton type="button" disabled={busy||disabled} onClick={restart}>Restart from saved account data</NativeButton></>}
  </>;
  if(parity)return <LegacyOnboardingDialog draft={draft} step={step} disabled={!!disabled||busy||stale||requiresRefresh} dirty={dirty} busy={busy}
   submit={submit} patch={patch} skipBirthday={skipBirthday} discard={discard} notices={notices} googleImport={<>{googlePanel}{googleSummary}</>}/>;
  return <section className="planner-form" aria-label="Guided account setup">
    <h3>Welcome · Step {step} of 6</h3>
    <p>Set up your study workspace. Your answers are saved together when you finish.</p>
    <form onSubmit={submit}>
      <fieldset disabled={disabled || busy || stale || requiresRefresh}>
        {step===1&&<>
          <label>First name<NativeInput value={draft.firstName} onChange={event=>patch('firstName',event.currentTarget.value)} maxLength={160} required autoComplete="given-name"/></label>
          <label>Last name<NativeInput value={draft.lastName} onChange={event=>patch('lastName',event.currentTarget.value)} maxLength={160} autoComplete="family-name"/></label>
        </>}
        {step===2&&<label>Date of birth (optional)<NativeInput type="date" value={draft.dob} onChange={event=>patch('dob',event.currentTarget.value)} autoComplete="bday"/></label>}
        {step===3&&<label>School year<NativeSelect required value={draft.yearGroup} onChange={event=>patch('yearGroup',event.currentTarget.value)}>
          <option value="">Choose your year</option>
          {yearGroups.map(year=><option key={year} value={year}>{year} Year</option>)}
        </NativeSelect></label>}
        {step===4&&<><label>School<NativeSelect required value={draft.schoolId} onChange={event=>patch('schoolId',event.currentTarget.value)}>
          <option value="">Choose your school</option>
          {onboardingSchools.map(school=><option key={school.id} value={school.id}>{school.name}</option>)}
        </NativeSelect></label><p>Your existing classes and timetable will not be replaced.</p></>}
        {step===5&&<>
          <label>Term starts<NativeInput type="date" required value={draft.termStart} onChange={event=>patch('termStart',event.currentTarget.value)}/></label>
          <label>Term ends<NativeInput type="date" required value={draft.termEnd} onChange={event=>patch('termEnd',event.currentTarget.value)}/></label>
        </>}
        {step===6&&<>
          <p>Next, build your timetable in the planner.</p>
          {hasSubjects?<p>Your existing subjects will be kept.</p>:<label>Subject names (optional, one per line)<NativeTextArea rows={6} maxLength={4800} value={names} onChange={event=>setNames(event.currentTarget.value)}/></label>}
          <p>{draft.firstName} · {draft.yearGroup} Year · {onboardingSchools.find(school=>school.id===draft.schoolId)?.name}</p>
          <p>{draft.termStart} to {draft.termEnd}</p>
        </>}
        {googlePanel}{googleSummary}
        <div className="study-actions">
          {step>1&&<NativeButton type="button" onClick={()=>{setStep(value=>value-1);setMessage('');}}>Back</NativeButton>}
          {step===2&&<NativeButton type="button" onClick={skipBirthday}>Skip birthday</NativeButton>}
          <NativeButton type="submit">{step===6?'Finish setup and open timetable':'Continue'}</NativeButton>
        </div>
      </fieldset>
    </form>
    {dirty&&<NativeButton type="button" disabled={busy} onClick={discard}>Discard unfinished setup</NativeButton>}
    {notices}
  </section>;
}
