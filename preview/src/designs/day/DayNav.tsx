/** My Day: every page one click away on a laptop; four tabs and a menu on a phone. */
import {Icon,type Props} from '../../parity/LegacyNavigation';
import {site} from '../../site';
import {useDesignNav,type NavGroup} from '../DesignNavigation';

const groups:readonly NavGroup[]=[
 {id:'day',label:'Your day',icon:'calendar',hrefs:['/','/tasks','/timetable','/study']},
 {id:'revise',label:'Revise',icon:'layers',hrefs:['/flashcards','/past-papers','/classes','/tools']},
 {id:'exams',label:'Exams',icon:'file-text',hrefs:['/tests-and-exams','/insights','/university-tools']},
 {id:'more',label:'Extras',icon:'grid',hrefs:['/games','/chat-rooms']}
];
const tabs=[['/','Today'],['/tasks','Tasks'],['/flashcards','Cards'],['/timetable','Week']] as const;

export function DayNav(props:Props){
 const nav=useDesignNav(props);
 return <><aside className="design-nav day-side">
  <span className="day-brand">{site.brand}</span>
  <nav aria-label="Main navigation">{groups.map(group=><div key={group.id}><h2>{group.label}</h2>{nav.inGroup(group).map(entry=>nav.link(entry,entry[0]==='/'?'Today':entry[2]))}</div>)}</nav>
  <div className="day-actions">{nav.actions}</div>
 </aside>
 <nav className="design-nav day-tabs" aria-label="Tabs">
  {tabs.map(([href,text])=>{const entry=nav.find(href);return entry&&nav.link(entry,text);})}
  <button type="button" onClick={nav.openMenu}><Icon name="grid"/><span>Menu</span>{nav.unread&&<i className="design-dot" aria-label="Unread activity"/>}</button>
 </nav>
 {nav.menu(groups,'Today')}{nav.panel}</>;
}
