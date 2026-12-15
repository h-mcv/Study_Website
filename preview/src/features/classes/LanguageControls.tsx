import type {ComponentProps,ReactNode} from 'react';
import {Button} from '../../ui/controls';
import {LegacyDialog} from '../../parity/LegacyDialog';
import './legacy-language.css';

export function LanguageButton({tone='plain',className='',...props}:ComponentProps<typeof Button>&{tone?:'plain'|'primary'|'ghost'|'danger'}){
 return <Button {...props} variant={tone==='plain'?'outline':tone==='danger'?'ghost':tone} className={'button language-button '+(tone==='danger'?'ghost danger':tone)+' '+className}/>;
}

export function LanguageDialog({title,children,footer,close,locked=false,wide=false}:{title:string;children:ReactNode;footer:ReactNode;close:()=>void;locked?:boolean;wide?:boolean}){
 return <LegacyDialog label={title} close={()=>{if(!locked)close();}} wide={wide}>
  <header className="language-dialog-head"><h2>{title}</h2><LanguageButton className="language-dialog-x" disabled={locked} onClick={close} aria-label="Close dialog">×</LanguageButton></header>
  <div className="language-dialog-main">{children}</div>
  <footer className="language-dialog-foot">{footer}</footer>
 </LegacyDialog>;
}
