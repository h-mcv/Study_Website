import { useEffect, useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';
const classes = (...values: (string | undefined | false)[]) => values.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size = 'md', full = false, loading = false, leading, trailing, className, children, disabled, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; full?: boolean; loading?: boolean; leading?: ReactNode; trailing?: ReactNode }) {
  return <button {...props} type={type} className={classes('sl-button',className)} data-variant={variant} data-size={size} data-full={full} disabled={disabled || loading} aria-busy={loading || undefined}>
    {loading ? <span className="sl-spinner" aria-hidden="true"/> : leading}{children}{trailing}
  </button>;
}
export function IconButton({ label, children, ...props }: Omit<Parameters<typeof Button>[0], 'aria-label'> & { label: string }) {
  return <Button {...props} aria-label={label} title={label} data-icon-only="true">{children}</Button>;
}
export function ButtonGroup({ label, children }: { label: string; children: ReactNode }) {
  return <div className="sl-button-group" role="group" aria-label={label}>{children}</div>;
}

type FieldProps = { label: string; description?: string | undefined; error?: string | undefined; id?: string };
function Field({ label, description, error, id, children }: FieldProps & { id: string; children: ReactNode }) {
  return <div className="sl-field">
    <label className="sl-label" htmlFor={id}>{label}</label>{children}
    {description && <span id={id+'-description'} className="sl-help">{description}</span>}
    {error && <span id={id+'-error'} className="sl-error" role="alert">{error}</span>}
  </div>;
}
function described(id: string, description?: string, error?: string, existing?: string) {
  return [existing, description && id+'-description', error && id+'-error'].filter(Boolean).join(' ') || undefined;
}
export function TextInput({ label, description, error, id, prefix, suffix, onClear, className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> & FieldProps & { prefix?: ReactNode; suffix?: ReactNode; onClear?: () => void }) {
  const generated = useId(); const fieldId = id ?? generated;
  return <Field label={label} id={fieldId} description={description} error={error}>
    <div className="sl-input-shell" data-invalid={Boolean(error)}>
      {prefix && <span className="sl-help">{prefix}</span>}
      <input {...props} id={fieldId} className={classes('sl-input',className)} aria-invalid={Boolean(error) || props['aria-invalid']} aria-describedby={described(fieldId,description,error,props['aria-describedby'])}/>
      {suffix && <span className="sl-help">{suffix}</span>}
      {onClear && <IconButton label={'Clear '+label} variant="ghost" disabled={props.disabled || props.readOnly} onClick={onClear}>×</IconButton>}
    </div>
  </Field>;
}
export function TextArea({ label, description, error, id, autoResize = false, showCount = false, className, value, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps & { autoResize?: boolean; showCount?: boolean }) {
  const generated = useId(); const fieldId = id ?? generated; const ref = useRef<HTMLTextAreaElement>(null);
  const [uncontrolledCount,setCount] = useState(String(props.defaultValue ?? '').length);
  useEffect(() => {
    const node=ref.current;
    if (!node || !autoResize) return;
    const previous=node.style.height;
    node.style.height='auto'; node.style.height=Math.min(480,node.scrollHeight+2)+'px';
    return () => {node.style.height=previous;};
  }, [autoResize,value,uncontrolledCount]);
  return <Field label={label} id={fieldId} description={description} error={error}>
    <textarea {...props} ref={ref} id={fieldId} value={value} className={classes('sl-input',className)} aria-invalid={Boolean(error) || props['aria-invalid']} aria-describedby={described(fieldId,description,error,props['aria-describedby'])} onChange={event=>{setCount(event.target.value.length);props.onChange?.(event);}}/>
    {showCount && <span className="sl-help sl-num">{value===undefined?uncontrolledCount:String(value).length}{props.maxLength!==undefined?' / '+props.maxLength:''} characters</span>}
  </Field>;
}

export type Choice = { id: string; label: string; disabled?: boolean; description?: string; group?: string; icon?: ReactNode };
export function SelectField({ label, description, error, id, options, value, onChange, disabled, placeholder }: FieldProps & { options: readonly Choice[]; value: string; onChange: (value: string)=>void; disabled?: boolean; placeholder?: string }) {
  const generated=useId();const fieldId=id??generated;
  const groups = [...new Set(options.flatMap(option=>option.group?[option.group]:[]))];
  const render=(option: Choice)=><option key={option.id} value={option.id} disabled={option.disabled}>{option.label}</option>;
  return <Field label={label} id={fieldId} description={description} error={error}>
    <select id={fieldId} className="sl-input" value={value} disabled={disabled} onChange={event=>onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={described(fieldId,description,error)}>
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {options.filter(option=>!option.group).map(render)}
      {groups.map(group=><optgroup key={group} label={group}>{options.filter(option=>option.group===group).map(render)}</optgroup>)}
    </select>
  </Field>;
}
export function Segmented({ label, options, value, onChange, full = false }: { label: string; options: readonly Choice[]; value: string; onChange: (id: string)=>void; full?: boolean }) {
  return <div className="sl-segments" data-full={full} role="group" aria-label={label}>
    {options.map(option=><button type="button" key={option.id} disabled={option.disabled} aria-pressed={option.id===value} onClick={()=>onChange(option.id)}>{option.icon} {option.label}</button>)}
  </div>;
}
export function Tabs({ label, options, value, onChange, children }: { label: string; options: readonly Choice[]; value: string; onChange: (id: string)=>void; children: ReactNode }) {
  const id=useId(); const refs=useRef(new Map<string,HTMLButtonElement>());
  const selectedIndex=options.findIndex(option=>option.id===value && !option.disabled);
  const focusIndex=selectedIndex<0?options.findIndex(option=>!option.disabled):selectedIndex;
  return <div className="sl-stack">
    <div className="sl-segments" role="tablist" aria-label={label} onKeyDown={event=>{
      const enabled=options.filter(option=>!option.disabled);
      const current=enabled.findIndex(option=>refs.current.get(option.id)===document.activeElement);
      if(!enabled.length||current<0)return;
      const next=event.key==='Home'?0:event.key==='End'?enabled.length-1:event.key==='ArrowRight'?(current+1)%enabled.length:event.key==='ArrowLeft'?(current+enabled.length-1)%enabled.length:-1;
      const option = enabled[next];
      if (!option) return;
      event.preventDefault();
      onChange(option.id);
      refs.current.get(option.id)?.focus();
    }}>{options.map((option,i)=><button type="button" role="tab" key={option.id} id={id+'-tab-'+i} aria-selected={selectedIndex===i} aria-controls={id+'-panel'} tabIndex={i===focusIndex?0:-1} disabled={option.disabled} ref={node=>{if(node)refs.current.set(option.id,node);else refs.current.delete(option.id);}} onClick={()=>onChange(option.id)}>{option.icon} {option.label}</button>)}</div>
    {selectedIndex>=0 && <div role="tabpanel" id={id+'-panel'} aria-labelledby={id+'-tab-'+selectedIndex} tabIndex={0}>{children}</div>}
  </div>;
}
export function Slider({ label, min, max, step = 1, value, onChange, unit = '', disabled, description }: { label: string; min: number; max: number; step?: number; value: number; onChange: (value: number)=>void; unit?: string; disabled?: boolean; description?: string }) {
  const id=useId();
  if (![min,max,step,value].every(Number.isFinite)||min>=max||step<=0||value<min||value>max) return <p className="sl-error">Invalid slider configuration.</p>;
  return <Field label={label} id={id} description={description}>
    <output htmlFor={id} className="sl-num">{value}{unit && ' '+unit}</output>
    <input id={id} type="range" className="sl-range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={String(value)+(unit?' '+unit:'')} aria-describedby={description?id+'-description':undefined} onChange={event=>onChange(event.target.valueAsNumber)}/>
    <div className="sl-row sl-help"><span>{min} {unit}</span><span className="sl-grow"/><span>{max} {unit}</span></div>
  </Field>;
}
export function Checkbox({ label, description, checked, onChange, indeterminate = false, disabled }: { label: string; description?: string; checked: boolean; onChange: (value: boolean)=>void; indeterminate?: boolean; disabled?: boolean }) {
  const id=useId();const ref=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(ref.current)ref.current.indeterminate=indeterminate;},[indeterminate,checked]);
  return <label className="sl-choice" htmlFor={id}><input ref={ref} id={id} type="checkbox" checked={checked} disabled={disabled} aria-describedby={description?id+'-desc':undefined} onChange={event=>onChange(event.target.checked)}/><span><span>{label}</span>{description && <span id={id+'-desc'} className="sl-help" style={{display:'block'}}>{description}</span>}</span></label>;
}
export function RadioGroup({ label, options, value, onChange, disabled }: { label: string; options: readonly Choice[]; value: string; onChange: (id: string)=>void; disabled?: boolean }) {
  const name=useId();
  return <fieldset className="sl-fieldset" disabled={disabled}><legend>{label}</legend>{options.map((option,i)=><label className="sl-choice" key={option.id}><input type="radio" name={name} checked={value===option.id} disabled={option.disabled} aria-describedby={option.description?name+'-'+i:undefined} onChange={()=>onChange(option.id)}/><span>{option.label}{option.description && <span className="sl-help" id={name+'-'+i} style={{display:'block'}}>{option.description}</span>}</span></label>)}</fieldset>;
}
export function Switch({ label, checked, onChange, description, disabled }: { label: string; checked: boolean; onChange: (value: boolean)=>void; description?: string; disabled?: boolean }) {
  const id=useId();
  return <div className="sl-field"><button type="button" role="switch" aria-checked={checked} disabled={disabled} aria-describedby={description?id:undefined} className="sl-switch" onClick={()=>onChange(!checked)}><span className="sl-switch-track" aria-hidden="true"/>{label}</button>{description && <span className="sl-help" id={id}>{description}</span>}</div>;
}
export function DateTimeField({ mode='date', ...props }: Omit<Parameters<typeof TextInput>[0],'type'> & { mode?: 'date' | 'time' | 'datetime-local' }) {
  // Native input uses a local calendar value; do not convert it to UTC here.
  return <TextInput {...props} type={mode}/>;
}
export function DateRange({ label, start, end, onChange, min, max }: {label: string;start: string;end: string;onChange:(range:{start:string;end:string})=>void;min?:string;max?:string}) {
  const invalid=Boolean(start&&end&&start>end);
  return <fieldset className="sl-fieldset"><legend>{label}</legend><div className="sl-grid"><DateTimeField label="Start date" value={start} min={min} max={end||max} onChange={event=>onChange({start:event.target.value,end})} onClear={()=>onChange({start:'',end})}/><DateTimeField label="End date" value={end} min={start||min} max={max} error={invalid?'End date must not precede start.':undefined} onChange={event=>onChange({start,end:event.target.value})} onClear={()=>onChange({start,end:''})}/></div></fieldset>;
}
export function ColorPicker({ label, value, onChange, presets = ['#2563eb','#0f766e','#b45309','#7c3aed','#dc2626'], disabled }: { label: string; value: string; onChange:(value:string)=>void; presets?:readonly string[];disabled?:boolean }) {
  const id=useId();const valid=(color:string)=>/^#[0-9a-f]{6}$/i.test(color);
  return <fieldset className="sl-fieldset" disabled={disabled}><legend>{label}</legend><div className="sl-stack">
    <div className="sl-row"><label htmlFor={id}>Custom colour</label><input id={id} type="color" value={valid(value)?value:'#2563eb'} onChange={event=>onChange(event.target.value)} style={{width:44,height:44}}/><span className="sl-num">{value}</span></div>
    <div className="sl-swatches" role="group" aria-label="Preset colours">{presets.filter(valid).map(color=><button type="button" key={color} className="sl-swatch" style={{backgroundColor:color}} aria-label={color} aria-pressed={value.toLowerCase()===color.toLowerCase()} onClick={()=>onChange(color)}/>)}</div>
  </div></fieldset>;
}
export function ThemeScope({ theme = 'light', children, style }: {theme?:'light'|'dark';children:ReactNode;style?:CSSProperties}) {
  return <div className="sl-ui" data-theme={theme} style={style}>{children}</div>;
}
