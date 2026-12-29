import {useSyncExternalStore} from 'react';
import {NativeInput} from '../ui/native-controls';
import {SettingsHelp} from '../features/account/SettingsHelp';
import {deviceReducesMotion,motionChoice,setMotionChoice,subscribeMotion} from './preference';

/** The animations switch. Applies at once, to this device only. */
export function MotionSetting(){
 const chosen=useSyncExternalStore(subscribeMotion,motionChoice,()=>true);
 const reduced=useSyncExternalStore(subscribeMotion,deviceReducesMotion,()=>false);
 return <section className="card section parity-settings-section" aria-label="Animation settings"><div className="settings-row">
  <div className="settings-title"><strong>Animations</strong><SettingsHelp label="Animations">Smooth transitions between pages, pop-ups and lists. Applies straight away, on this device only.{reduced?' Your device is set to reduce motion, so animations stay off.':''}</SettingsHelp></div>
  <label className="switch-row">
   <NativeInput unstyled type="checkbox" aria-label="Animations" checked={chosen&&!reduced} disabled={reduced} onChange={event=>setMotionChoice(event.currentTarget.checked)}/>
   {reduced?'Off (reduce motion)':chosen?'On':'Off'}
  </label>
 </div></section>;
}
