import type { ComponentPropsWithRef } from 'react';
import { Button } from './controls';

/** Shared native form primitives for migrating existing labelled forms.
 * Preserve native name/value, uncontrolled defaults, submit semantics, events,
 * refs, constraint validation and disabled fieldsets.
 * Compact legacy toolbars and other original controls can supply their own styling.
 */
type NativeProps<Tag extends 'button'|'input'|'select'|'textarea'>=ComponentPropsWithRef<Tag>&{unstyled?:boolean};
const classes=(...values:(string|undefined)[])=>values.filter(Boolean).join(' ');
export function NativeButton({type='submit',className,unstyled,...props}:NativeProps<'button'>){
 if(unstyled)return <button {...props} type={type} className={className}/>;
 return <Button {...props} type={type} {...(className===undefined?{}:{className})} variant={props['aria-pressed']===true||type==='submit'?'primary':'outline'}/>;
}
export function NativeInput({className,type='text',unstyled,...props}:NativeProps<'input'>){
 const style=type==='hidden'?undefined:type==='checkbox'||type==='radio'?'sl-native-choice':type==='range'?'sl-range':type==='file'?'sl-native-file':'sl-input';
 return <input {...props} type={type} className={unstyled?className:classes(style,className)}/>;
}
export function NativeSelect({className,unstyled,...props}:NativeProps<'select'>){
 return <select {...props} className={unstyled?className:classes('sl-input',className)}/>;
}
export function NativeTextArea({className,unstyled,...props}:NativeProps<'textarea'>){
 return <textarea {...props} className={unstyled?className:classes('sl-input',className)}/>;
}
