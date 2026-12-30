/** Up Next: five short tabs, grouped by what you came to do. */
import {Icon,type Props} from '../../parity/LegacyNavigation';
import {site} from '../../site';
import {linkFor,useDesignNav,type NavGroup} from '../DesignNavigation';

const tabs:readonly NavGroup[]=[
 {id:'now',label:'Now',icon:'target',hrefs:['/']},
 {id:'plan',label:'Plan',icon:'calendar',hrefs:['/tasks','/study','/timetable']},
 {id:'revise',label:'Revise',icon:'layers',hrefs:['/flashcards','/past-papers','/classes','/tools']},
 {id:'exams',label:'Exams',icon:'file-text',hrefs:['/tests-and-exams','/insights','/university-tools']},
 {id:'more',label:'More',icon:'grid',hrefs:['/games','/chat-rooms']}
];

export function NextNav(props:Props){
 const nav=useDesignNav(props);
 const active=tabs.find(tab=>tab.hrefs.includes(nav.current))??tabs[0]!;
 const pages=nav.inGroup(active);
 return <><header className="design-nav next-nav">
  <div className="next-bar">
   <span className="next-brand">{site.brand}</span>
   <nav className="next-tabs" aria-label="Main navigation">{tabs.map(tab=>{const first=nav.inGroup(tab)[0];return first&&<a key={tab.id} href={linkFor(first[0])} aria-current={active.id===tab.id?'true':undefined} onClick={props.onNavigate}><Icon name={tab.icon}/><span>{tab.label}</span>{tab.id==='more'&&nav.unread&&<i className="design-dot" aria-label="Unread activity"/>}</a>;})}</nav>
   <div className="next-actions">{nav.actions}</div>
  </div>
  {pages.length>1&&<nav className="design-subnav" aria-label={active.label+' pages'}>{pages.map(entry=>nav.link(entry))}</nav>}
 </header>{nav.panel}</>;
}
