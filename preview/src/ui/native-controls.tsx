import type { ComponentPropsWithRef } from 'react';
import { Button } from './controls';

/** Shared native form primitives for migrating existing labelled forms.
 * Preserve native name/value, uncontrolled defaults, submit semantics, events,
 * refs, constraint validation and disabled fieldsets.
 */
const classes=(...values:(string|undefined)[])=>values.filter(Boolean).join(' ');
export function NativeButton({type='submit',className,...props}:ComponentPropsWithRef<'button'>){
 return <Button {...props} type={type} {...(className===undefined?{}:{className})} variant={props['aria-pressed']===true||type==='submit'?'primary':'outline'}/>;
}
export function NativeInput({className,type='text',...props}:ComponentPropsWithRef<'input'>){
 const style=type==='hidden'?undefined:type==='checkbox'||type==='radio'?'sl-native-choice':type==='range'?'sl-range':type==='file'?'sl-native-file':'sl-input';
 return <input {...props} type={type} className={classes(style,className)}/>;
}
export function NativeSelect({className,...props}:ComponentPropsWithRef<'select'>){
 return <select {...props} className={classes('sl-input',className)}/>;
}
export function NativeTextArea({className,...props}:ComponentPropsWithRef<'textarea'>){
 return <textarea {...props} className={classes('sl-input',className)}/>;
}
