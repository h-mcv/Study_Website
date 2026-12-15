import type {ReactNode} from 'react';
import './settings-sections.css';

export function SettingsSection({title,children}:{title:string;children:ReactNode}){
 return <section className="settings-category" aria-label={title}><h3 className="settings-category-heading">{title}</h3>{children}</section>;
}
