// Original sidebar order and icon geometry from legacy index.html (d7be576).
import {useEffect,useRef,useState,type MouseEvent} from 'react';
import type {ParitySocialBadges} from './presentation';
import {site,variant} from '../site';
import {previewTools,previewToolPath,toolVisible,type PreviewTool} from '../tools';
import {workspaceRoutes,type WorkspaceRoute} from '../workspace-routes';
export type Props={workspace:WorkspaceRoute|null;tool:PreviewTool|null;account:boolean;socialBadges?:ParitySocialBadges|undefined;helloUnread?:number|null;yearGroup:string;mode:'expanded'|'collapsed'|'hover';onNavigate:(e:MouseEvent<HTMLAnchorElement>)=>void;onSettings:()=>void;onSearch?:()=>void;onAdmin:()=>void};
function iconBody(name:string){switch(name){case 'star': return <><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></>;
case 'home': return <><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></>;
case 'check-square': return <><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></>;
case 'layers': return <><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></>;
case 'edit': return <><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></>;
case 'grid': return <><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></>;
case 'file-text': return <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></>;
case 'archive': return <><polyline points="21 8 21 21 3 21 3 8"></polyline><rect x="1" y="3" width="22" height="5"></rect><line x1="10" y1="12" x2="14" y2="12"></line></>;
case 'target': return <><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></>;
case 'trending-up': return <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></>;
case 'calendar': return <><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></>;
case 'tool': return <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></>;
case 'message-circle': return <><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></>;
case 'gamepad': return <><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><circle cx="15.5" cy="12.5" r="1"></circle><circle cx="18" cy="10" r="1"></circle><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.544-.604-6.584-.685-7.258-.007-.051-.011-.1-.017-.152A4 4 0 0 0 17.32 5z"></path></>;
case 'search': return <><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></>;
case 'settings': return <><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></>;default:return null;}}
export function Icon({name}:{name:string}){return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconBody(name)}</svg>;}
export const entries=[
 ['/', 'home','Dashboard'],['/tasks','check-square','Tasks'],['/study','edit','Study'],['/classes','grid','Classes'],
 ['/flashcards','layers','Flashcards'],['/tests-and-exams','file-text','Tests & Exams'],['/past-papers','archive','Past Papers'],
 ['/university-tools','target','University Tools'],['/insights','trending-up','Insights'],
 ['/timetable','calendar','Timetable'],['/tools','tool','Tools'],['/games','gamepad','Fun'],['/chat-rooms','message-circle','Chat']
] as const;
export function useNavigationSearch({account,onNavigate,onSearch,onAdmin}:Pick<Props,'account'|'onNavigate'|'onSearch'|'onAdmin'>){
 const [searchOpen,setSearchOpen]=useState(false),[query,setQuery]=useState('');
 const input=useRef<HTMLInputElement>(null),searchButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(searchOpen)input.current?.focus();},[searchOpen]);
 function close(){setSearchOpen(false);setQuery('');searchButton.current?.focus();}
 function openSearch(){if(onSearch)onSearch();else setSearchOpen(true);}
 const routes=Object.entries(workspaceRoutes).filter(([id,item])=>id!=='account-preview'&&id!=='cao-planner'&&(!('lcOnly' in item)||variant==='lc')).map(([id,item])=>({href:'/'+id,label:item.label}));
 const tools=Object.entries(previewTools).filter(([id])=>toolVisible(id as PreviewTool,variant)).map(([id,label])=>({href:previewToolPath(id as PreviewTool),label}));
 const results=[{href:'/',label:'Dashboard'},...routes,...tools].filter(item=>item.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0,25);
 const panel=searchOpen&&<div className="parity-search" onKeyDown={e=>{if(e.key==='Escape')close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}><section className="parity-search-panel" role="dialog" aria-modal="true" aria-label="Search"><div className="page-header"><h2>Search</h2><button className="button" type="button" onClick={close}>Close</button></div><label>Search pages and tools<input ref={input} type="search" value={query} onChange={e=>setQuery(e.currentTarget.value)}/></label>
  {query.trim().toLowerCase()==='admin'&&account&&<button type="button" className="button" onClick={()=>{close();onAdmin();}}>Open admin dashboard</button>}
  {results.map(item=><a href={item.href} key={item.href} onClick={e=>{onNavigate(e);close();}}>{item.label}</a>)}{results.length===0&&<p>No results.</p>}</section></div>;
 return {openSearch,searchButton,panel};
}
/** Which destinations this student sees, and which one is showing. */
export function navigationState({workspace,tool,account}:Pick<Props,'workspace'|'tool'|'account'>){
 const visible=entries.filter(([href])=>(href!='/university-tools'||variant==='lc')&&(href!='/chat-rooms'||account||variant==='lc'));
 const current:string=tool?'/tools':workspace==='sparky-closet'?'/games':workspace==='cao-planner'?'/university-tools':workspace==='study-planner'?'/':workspace?'/'+workspace:'/';
 return {visible,current};
}
export function NavigationBadges({href,socialBadges,helloUnread}:{href:string;socialBadges?:ParitySocialBadges|undefined;helloUnread?:number|null|undefined}){
 return <>{href==='/chat-rooms'&&!!socialBadges?.chat&&<span className="nav-activity-badge" aria-label={socialBadges.chat+' unread rooms or invitations'}>{socialBadges.chat>99?'99+':socialBadges.chat}</span>}{href==='/chat-rooms'&&typeof helloUnread==='number'&&helloUnread>0&&<span className="nav-activity-badge" aria-label={helloUnread+' unread Hello messages'}>{helloUnread>99?'99+':helloUnread}</span>}{href==='/games'&&!!socialBadges?.games&&<span className="nav-activity-badge" aria-label={socialBadges.games+' game invitations or turns'}>{socialBadges.games>99?'99+':socialBadges.games}</span>}</>;
}
export function LegacyNavigation(props:Props){
 const {socialBadges,helloUnread,mode,onNavigate,onSettings}=props;
 const {openSearch,searchButton,panel}=useNavigationSearch(props);
 const {visible,current}=navigationState(props);
 return <><aside className={mode==='collapsed'?'sidebar collapsed':'sidebar'}><div className="brand"><span className="brand-mark"><Icon name="star"/></span><span className="brand-label">{site.brand}</span></div>
  <nav className="nav" aria-label="Main navigation">{visible.map(([href,icon,label])=><a key={href} href={href} className={current===href?'active':''} aria-current={current===href?'page':undefined} aria-label={label} onClick={onNavigate}><b aria-hidden="true"><Icon name={icon}/></b><span>{label}</span><NavigationBadges href={href} socialBadges={socialBadges} helloUnread={helloUnread}/></a>)}</nav>
  <div className="sidebar-footer"><button ref={searchButton} type="button" aria-label="Search" onClick={openSearch}><Icon name="search"/><span>Search</span></button><button type="button" aria-label="Settings" onClick={onSettings}><Icon name="settings"/><span>Settings</span></button></div></aside>
  {panel}
 </>;
}
