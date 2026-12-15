import {SettingsHelp,preferenceHelp} from './SettingsHelp';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { type AccountStudyWriter } from '../../data/account-study-writer';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot';
import { NativeButton, NativeInput } from '../../ui/native-controls';
import { timetableStyles, type TimetableStyle } from '../planner/timetable-layout';
import {
  accountPreferenceFlags,
  applyAccountPreferences,
  readAccountPreferences,
  type AccountPreferencePatch,
  type AccountPreferences
} from './account-preferences';
import './legacy-account-preferences.css';
import {SettingsSection} from './SettingsSection';

const themeChoices = [
  { id: 'light', label: '☀ Light' },
  { id: 'dark', label: '☾ Dark' },
  { id: 'color', label: '🎨 Colour' }
] as const;

const sidebarChoices = [
  { id: 'hover', label: 'Expand on hover' },
  { id: 'expanded', label: 'Always expanded' },
  { id: 'collapsed', label: 'Always collapsed' }
] as const;

const timetableDescriptions: Record<TimetableStyle, string> = {
  boxes: 'The classic rounded time-grid (default).',
  outline: 'Same grid, ghost cards with just a coloured border.',
  monochrome: 'Same grid, every class shaded from one colour you pick.',
  table: 'A period-table look, hour rows with translucent class chips.',
  periods: 'A compact table indexed by class period, not the clock.',
  agenda: 'Each day as a simple scrollable list, no time-grid.',
  day: 'One day at a time, full width, with tabs to switch.',
  subject: 'Grouped by class instead of by day.',
  gantt: 'Each day as one row, classes as horizontal bars.',
  clock: 'Each day as a 24-hour clock face.'
};

type PreferenceFlag = typeof accountPreferenceFlags[number];

const switches: Record<PreferenceFlag, { title: string; description: string; label: string }> = {
  notificationsEnabled: {
    title: 'Notifications',
    description: 'Only for genuinely important things — a test tomorrow, a CAO hard deadline in the next couple of days. Nothing more frequent than that.',
    label: 'Enable browser notifications'
  },
  chatNotificationsEnabled: {
    title: 'Chat notifications',
    description: 'Desktop notifications when you get a new direct message or chat room message. Unread badges remain available regardless of this setting.',
    label: 'Enable desktop notifications for chat'
  },
  dyslexiaMode: {
    title: 'Dyslexia-friendly',
    description: 'Slows down the guided tour, giving more time to read each step before it moves on.',
    label: 'Slow down guided tours'
  },
  flashcardTtsEnabled: {
    title: 'Flashcard audio',
    description: "Reads terms aloud in Click Through, Listening mode, and Gravity — uses your browser's built-in voice, no extra sign-in.",
    label: 'Speak flashcard terms aloud'
  },
  flashcardFocusMode: {
    title: 'Flashcard focus mode',
    description: "Hides the sidebar and header while you're in an active flashcard session, to cut down on distractions.",
    label: 'Hide navigation during flashcard sessions'
  }
};

function ChoiceRow<T extends string>({ title, description, choices, selected, onChoose, children }: {
  title: string;
  description: string;
  choices: readonly { id: T; label: string }[];
  selected: T;
  onChoose: (id: T) => void;
  children?: ReactNode;
}) {
  return <section className="settings-row card settings-stack">
    <div className="settings-title"><strong>{title}</strong><SettingsHelp label={title}>{description}</SettingsHelp></div>
    <div className="settings-original-choice-row" role="group" aria-label={title}>
      {choices.map(({ id, label }) => <NativeButton unstyled type="button" key={id}
        className={'button ' + (selected === id ? 'primary' : 'ghost')}
        aria-pressed={selected === id} onClick={() => onChoose(id)}>{label}</NativeButton>)}
    </div>
    {children}
  </section>;
}

function ColourPicker({ label, value, onChoose }: {
  label: string;
  value: string;
  onChoose: (value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = useEffectEvent(() => {
    const input = inputRef.current;
    if (!input) return;
    const chosen = input.value;
    input.value = value;
    onChoose(chosen);
  });

  useEffect(() => {
    const input = inputRef.current;
    if (input) input.value = value;
  }, [value]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    // A native change commits the picker selection. React's input callback
    // also fires for intermediate colours while the picker is still open.
    const listener = () => handleChange();
    input.addEventListener('change', listener);
    return () => input.removeEventListener('change', listener);
  }, []);

  return <div className="settings-colour-row"><label className="settings-original-colour">{label}
    <NativeInput unstyled ref={inputRef} type="color" defaultValue={value}/>
  </label><SettingsHelp label={label}>{label==='Site colour'?preferenceHelp.themeAccentColor:preferenceHelp.timetableAccentColor}</SettingsHelp></div>;
}

export function LegacyAccountPreferencesPanel({
  snapshot, revision, writer, disabled = false, onPendingChange, between, grouped = false
}: {
  snapshot: LegacyStudySnapshot;
  revision: string;
  writer: Pick<AccountStudyWriter, 'commit'>;
  disabled?: boolean;
  onPendingChange?: (pending: boolean) => void;
  between?: ReactNode;
  grouped?: boolean;
}) {
  const preferences = readAccountPreferences(snapshot.settings);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ revision: string; message: string; reload: boolean } | null>(null);
  const currentFailure = failure?.revision === revision ? failure : null;
  const locked = disabled || busy || currentFailure?.reload === true;

  async function save(patch: AccountPreferencePatch, requestPermission = false) {
    if (locked || pending.current) return;
    pending.current = true;
    setBusy(true);
    onPendingChange?.(true);
    setFailure(null);
    const refreshMessage = 'The preference change could not be confirmed. Refresh and review your settings.';
    try {
      if (requestPermission && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => undefined);
      }
      const result = await writer.commit(revision, current => applyAccountPreferences(current, patch));
      if (result.status === 'rejected') {
        setFailure({ revision, message: result.message, reload: false });
      } else if (result.status !== 'saved') {
        setFailure({ revision, message: refreshMessage, reload: true });
      }
    } catch {
      setFailure({ revision, message: refreshMessage, reload: true });
    } finally {
      pending.current = false;
      setBusy(false);
      onPendingChange?.(false);
    }
  }

  function chooseTheme(theme: AccountPreferences['theme']) {
    const resetTimetable = theme === 'color' && (
      preferences.timetableStyle !== 'monochrome' ||
      preferences.timetableAccentColor.toLowerCase() !== preferences.themeAccentColor.toLowerCase()
    );
    if (theme !== preferences.theme || resetTimetable) void save({ theme });
  }

  function chooseColour(key: 'themeAccentColor' | 'timetableAccentColor', value: string) {
    if (preferences[key].toLowerCase() !== value.toLowerCase()) void save({ [key]: value });
  }

  const appearance = <fieldset className="settings-original-preferences" disabled={locked} aria-label="Appearance and layout">
      <ChoiceRow title="Appearance" description={preferenceHelp.theme}
        choices={themeChoices} selected={preferences.theme} onChoose={chooseTheme}>
        {preferences.theme === 'color' && <ColourPicker label="Site colour" value={preferences.themeAccentColor}
          onChoose={value => chooseColour('themeAccentColor', value)}/>}
      </ChoiceRow>
      <section className="settings-row card settings-stack">
        <div className="settings-title"><strong>Timetable style</strong><SettingsHelp label="Timetable style"><span className="settings-help-options" role="list">{timetableStyles.map(({id,label})=><span className="settings-help-option" role="listitem" key={id}><strong>{label}</strong><span>{timetableDescriptions[id]}</span></span>)}</span></SettingsHelp></div>
        <div className="type-picker" role="group" aria-label="Timetable style">
          {timetableStyles.map(({ id, label }) => <NativeButton unstyled type="button" key={id}
            className={'type-option' + (preferences.timetableStyle === id ? ' selected' : '')}
            aria-pressed={preferences.timetableStyle === id}
            onClick={() => { if (preferences.timetableStyle !== id) void save({ timetableStyle: id }); }}>
            <strong>{label}</strong>
          </NativeButton>)}
        </div>
        {preferences.timetableStyle === 'monochrome' && <ColourPicker label="Timetable colour" value={preferences.timetableAccentColor}
          onChoose={value => chooseColour('timetableAccentColor', value)}/>}
      </section>
      <ChoiceRow title="Sidebar" description={preferenceHelp.sidebarMode}
        choices={sidebarChoices} selected={preferences.sidebarMode}
        onChoose={sidebarMode => { if (preferences.sidebarMode !== sidebarMode) void save({ sidebarMode }); }}/>
    </fieldset>;
  const renderFlags=(flags:readonly PreferenceFlag[],label='Notifications and accessibility')=>    <fieldset className="settings-original-preferences" disabled={locked} aria-label={label}>
      {flags.map(key => {
        const { title, description, label } = switches[key];
        return <section className="settings-row card settings-original-switch" key={key}>
          <div className="settings-title"><strong>{title}</strong><SettingsHelp label={title}>{description} When off, this feature is disabled.</SettingsHelp></div>
          <label className="switch-row">
            <NativeInput unstyled type="checkbox" aria-label={label} checked={preferences[key]}
              onChange={event => {
                const checked = event.currentTarget.checked;
                void save({ [key]: checked }, checked && (key === 'notificationsEnabled' || key === 'chatNotificationsEnabled'));
              }}/>
            <span aria-hidden="true">{preferences[key]?'On':'Off'}</span>
          </label>
        </section>;
      })}
    </fieldset>;
  return <>
    {grouped?<>
      <SettingsSection title="Appearance">{appearance}</SettingsSection>
      <SettingsSection title="School and study settings">{between}{renderFlags(['flashcardTtsEnabled','flashcardFocusMode'],'Flashcard preferences')}</SettingsSection>
      <SettingsSection title="Notifications">{renderFlags(['notificationsEnabled','chatNotificationsEnabled'],'Notification preferences')}</SettingsSection>
      <SettingsSection title="Accessibility">{renderFlags(['dyslexiaMode'],'Accessibility preferences')}</SettingsSection>
    </>:<>{appearance}{between}{renderFlags(accountPreferenceFlags)}</>}
    {currentFailure && <p className="small" role="status">{currentFailure.message}</p>}
  </>;
}
