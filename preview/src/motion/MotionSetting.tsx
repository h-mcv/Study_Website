import {useSyncExternalStore} from 'react';
import {NativeSelect} from '../ui/native-controls';
import {SettingsHelp} from '../features/account/SettingsHelp';
import {deviceReducesMotion,motionChoice,motionLevels,setMotionChoice,subscribeMotion,type MotionLevel} from './preference';

/** The animations choice. Applies at once, to this device only. */
export function MotionSetting(){
 const chosen=useSyncExternalStore(subscribeMotion,motionChoice,():MotionLevel=>'normal');
 const reduced=useSyncExternalStore(subscribeMotion,deviceReducesMotion,()=>false);
 return <section className="card section parity-settings-section" aria-label="Animation settings"><div className="settings-row">
  <div className="settings-title"><strong>Animations</strong><SettingsHelp label="Animations">Normal is smooth and quiet. Fancy adds bigger effects such as confetti, rings and ripples. Applies straight away, on this device only.{reduced?' Your device is set to reduce motion, so animations stay off.':''}</SettingsHelp></div>
  <NativeSelect aria-label="Animations" value={reduced?'none':chosen} disabled={reduced} onChange={event=>setMotionChoice(event.currentTarget.value as MotionLevel)}>
   {motionLevels.map(level=><option key={level.id} value={level.id}>{level.label}</option>)}
  </NativeSelect>
 </div></section>;
}
