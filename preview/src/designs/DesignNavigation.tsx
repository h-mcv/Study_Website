/**
 * The menu for whichever design is chosen. Every design offers the same
 * destinations, badges, search and settings as the classic sidebar.
 */
import {useEffect} from 'react';
import {entries,LegacyNavigation,navigationState,type Props} from '../parity/LegacyNavigation';
import {useDesign} from './preference';
import {LineNav} from './line/LineNav';
import {PaperNav} from './paper/PaperNav';
import {SummitNav} from './summit/SummitNav';

export type NavEntry=typeof entries[number];
const grouping=[
 {id:'today',hrefs:['/','/tasks','/timetable']},
 {id:'study',hrefs:['/study','/classes','/flashcards']},
 {id:'exams',hrefs:['/tests-and-exams','/past-papers','/university-tools','/insights']},
 {id:'more',hrefs:['/tools','/games','/chat-rooms']}
] as const;
export type GroupId=typeof grouping[number]['id'];
export function navigationGroups(visible:readonly NavEntry[]){
 return grouping.map(group=>({id:group.id,items:group.hrefs.flatMap(href=>visible.filter(entry=>entry[0]===href))}));
}
export const groupOf=(href:string):GroupId=>grouping.find(group=>(group.hrefs as readonly string[]).includes(href))?.id??'more';

export function DesignNavigation(props:Props){
 const design=useDesign();
 const {current}=navigationState(props);
 useEffect(()=>{document.documentElement.dataset.section=groupOf(current);},[current]);
 // On a narrow screen the menu scrolls sideways: keep the current page in view.
 useEffect(()=>{
  const link=document.querySelector<HTMLElement>('.design-nav [aria-current="page"]');
  let scroller=link?.parentElement??null;
  while(scroller&&!(scroller.scrollWidth>scroller.clientWidth+1&&/auto|scroll/.test(getComputedStyle(scroller).overflowX)))scroller=scroller.parentElement;
  if(!link||!scroller)return;
  const box=link.getBoundingClientRect(),frame=scroller.getBoundingClientRect();
  scroller.scrollLeft+=box.left+box.width/2-(frame.left+frame.width/2);
 },[current,design]);
 if(design==='line')return <LineNav {...props}/>;
 if(design==='paper')return <PaperNav {...props}/>;
 if(design==='summit')return <SummitNav {...props}/>;
 return <LegacyNavigation {...props}/>;
}
