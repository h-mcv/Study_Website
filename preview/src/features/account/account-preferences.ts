import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

export const accountPreferenceChoices = {
  theme: ['light','dark','color'],
  sidebarMode: ['hover','expanded','collapsed'],
  timetableStyle: ['boxes','outline','monochrome','table','periods','agenda','day','subject','gantt','clock']
} as const;
export const accountPreferenceFlags = [
  'notificationsEnabled','chatNotificationsEnabled','dyslexiaMode','flashcardTtsEnabled','flashcardFocusMode'
] as const;
export const accountPreferenceColors = ['themeAccentColor','timetableAccentColor'] as const;
export type PreferenceKey = keyof typeof accountPreferenceChoices | typeof accountPreferenceFlags[number] | typeof accountPreferenceColors[number];
export const preferenceDefaults = {
  theme:'light', sidebarMode:'hover', timetableStyle:'boxes',
  themeAccentColor:'#E93D82', timetableAccentColor:'#E93D82',
  notificationsEnabled:false, chatNotificationsEnabled:false, dyslexiaMode:false,
  flashcardTtsEnabled:true, flashcardFocusMode:false
} as const;

export type AccountPreferences = {
  [K in keyof typeof accountPreferenceChoices]: typeof accountPreferenceChoices[K][number]
} & Record<typeof accountPreferenceFlags[number],boolean> & Record<typeof accountPreferenceColors[number],string>;
export type AccountPreferencePatch = Partial<AccountPreferences>;

const choiceKeys=Object.keys(accountPreferenceChoices) as (keyof typeof accountPreferenceChoices)[];
const allKeys=new Set<string>([...choiceKeys,...accountPreferenceFlags,...accountPreferenceColors]);
const validColor=(value:unknown):value is string=>typeof value==='string'&&/^#[a-fA-F0-9]{6}$/.test(value);

/** Read only recognised values. Unknown saved values are retained in storage
 * until an explicit edit; defaults are for rendering, never automatic writes.
 */
export function readAccountPreferences(settings:Record<string,unknown>):AccountPreferences {
  const values:Record<string,unknown>={...preferenceDefaults};
  for(const key of choiceKeys)if((accountPreferenceChoices[key] as readonly unknown[]).includes(settings[key]))values[key]=settings[key];
  for(const key of accountPreferenceFlags)if(typeof settings[key]==='boolean')values[key]=settings[key];
  for(const key of accountPreferenceColors)if(validColor(settings[key]))values[key]=settings[key];
  return values as AccountPreferences;
}

/** Original preference keys only; the verified account writer owns CAS.
 * Match the legacy colour-mode relationship without touching unrelated data.
 */
export function applyAccountPreferences(snapshot:LegacyStudySnapshot,patch:AccountPreferencePatch) {
  if(!isRecord(patch)||!Object.keys(patch).length||Object.keys(patch).some(key=>!allKeys.has(key)))
    return {error:'Choose a supported account preference.'} as const;
  const settings={...snapshot.settings};
  for(const key of choiceKeys){
    if(!Object.hasOwn(patch,key))continue;
    const value=patch[key];
    if(!(accountPreferenceChoices[key] as readonly unknown[]).includes(value))return {error:'Choose a supported appearance or timetable option.'} as const;
    settings[key]=value;
  }
  for(const key of accountPreferenceFlags){
    if(!Object.hasOwn(patch,key))continue;
    const value=patch[key];
    if(typeof value!=='boolean')return {error:'Choose a valid on or off preference.'} as const;
    settings[key]=value;
  }
  for(const key of accountPreferenceColors){
    if(!Object.hasOwn(patch,key))continue;
    const value=patch[key];
    if(!validColor(value))return {error:'Choose a six-digit colour.'} as const;
    settings[key]=value;
  }
  if(settings.theme==='color'&&(Object.hasOwn(patch,'theme')||Object.hasOwn(patch,'themeAccentColor'))){
    const accent=validColor(settings.themeAccentColor)?settings.themeAccentColor:preferenceDefaults.themeAccentColor;
    settings.themeAccentColor=accent;
    if(!Object.hasOwn(patch,'timetableAccentColor'))settings.timetableAccentColor=accent;
    // Selecting Colour mode switches to monochrome unless the same reviewed
    // edit explicitly selects another timetable style afterwards.
    if(Object.hasOwn(patch,'theme')&&!Object.hasOwn(patch,'timetableStyle'))settings.timetableStyle='monochrome';
  }
  return {snapshot:{...snapshot,settings}};
}
