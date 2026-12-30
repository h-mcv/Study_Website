/**
 * The menu for whichever design is chosen. Every design offers the same
 * destinations, badges, search and settings as the classic sidebar.
 */
import {useEffect,useState} from 'react';
import {entries,Icon,LegacyNavigation,NavigationBadges,navigationState,useNavigationSearch,type Props} from '../parity/LegacyNavigation';
import {LegacyDialog} from '../parity/LegacyDialog';
import {pagesDemo} from '../pages-path';
import {useDesign} from './preference';
import {NextNav} from './next/NextNav';
import {DayNav} from './day/DayNav';
import {SubjectsNav} from './subjects/SubjectsNav';

export type NavEntry=typeof entries[number];
export type NavGroup={id:string;label:string;icon:string;hrefs:readonly string[]};

/** The demo's "/" is the signed-out front page, so its home link goes to the planner. */
export const linkFor=(href:string)=>href==='/'&&pagesDemo?'/study-planner':href;

export function useDesignNav(props:Props){
 const {visible,current}=navigationState(props);
 const search=useNavigationSearch(props);
 const [menuOpen,setMenuOpen]=useState(false);
 const find=(href:string)=>visible.find(entry=>entry[0]===href);
 const inGroup=(group:NavGroup)=>group.hrefs.flatMap(href=>{const entry=find(href);return entry?[entry]:[];});
 function link([href,icon,label]:NavEntry,text:string=label){
  return <a key={href} href={linkFor(href)} aria-current={current===href?'page':undefined} aria-label={label} onClick={event=>{props.onNavigate(event);setMenuOpen(false);}}>
   <Icon name={icon}/><span>{text}</span><NavigationBadges href={href} socialBadges={props.socialBadges} helloUnread={props.helloUnread}/></a>;
 }
 const unread=!!(props.socialBadges?.chat||props.socialBadges?.games||props.helloUnread);
 const actions=<>
  <button ref={search.searchButton} type="button" aria-label="Search" onClick={search.openSearch}><Icon name="search"/><span>Search</span></button>
  <button type="button" aria-label="Settings" onClick={props.onSettings}><Icon name="settings"/><span>Settings</span></button>
 </>;
 /** Every page in one sheet, for the places a short bar cannot hold them all. */
 const menu=(groups:readonly NavGroup[],home:string)=>menuOpen&&<LegacyDialog label="All pages" wide close={()=>setMenuOpen(false)}>
  <div className="design-menu">
   <div className="design-menu-head"><h2>All pages</h2><button type="button" className="button" onClick={()=>setMenuOpen(false)}>Close</button></div>
   {groups.map(group=><section key={group.id}><h3>{group.label}</h3><div>{inGroup(group).map(entry=>link(entry,entry[0]==='/'?home:entry[2]))}</div></section>)}
   <div className="design-menu-actions"><button type="button" className="button" onClick={()=>{setMenuOpen(false);search.openSearch();}}>Search</button><button type="button" className="button" onClick={()=>{setMenuOpen(false);props.onSettings();}}>Settings</button></div>
  </div>
 </LegacyDialog>;
 return {current,find,inGroup,link,actions,unread,menu,openMenu:()=>setMenuOpen(true),panel:search.panel};
}
export type DesignNav=ReturnType<typeof useDesignNav>;

export function DesignNavigation(props:Props){
 const design=useDesign();
 const {current}=navigationState(props);
 // On a narrow screen a menu row may scroll sideways: keep the current page in view.
 useEffect(()=>{
  const link=document.querySelector<HTMLElement>('.design-subnav [aria-current="page"]');
  const scroller=link?.parentElement;
  if(!link||!scroller)return;
  const box=link.getBoundingClientRect(),frame=scroller.getBoundingClientRect();
  scroller.scrollLeft+=box.left+box.width/2-(frame.left+frame.width/2);
 },[current,design]);
 if(design==='next')return <NextNav {...props}/>;
 if(design==='day')return <DayNav {...props}/>;
 if(design==='subjects')return <SubjectsNav {...props}/>;
 return <LegacyNavigation {...props}/>;
}
