/** Subjects: the few pages used every day across the top, everything else in one sheet. */
import {Icon,type Props} from '../../parity/LegacyNavigation';
import {site} from '../../site';
import {useDesignNav,type NavGroup} from '../DesignNavigation';

const groups:readonly NavGroup[]=[
 {id:'study',label:'Study',icon:'layers',hrefs:['/','/flashcards','/past-papers','/classes','/study','/tools']},
 {id:'plan',label:'Plan',icon:'calendar',hrefs:['/tasks','/timetable']},
 {id:'exams',label:'Exams',icon:'file-text',hrefs:['/tests-and-exams','/insights','/university-tools']},
 {id:'more',label:'Extras',icon:'grid',hrefs:['/games','/chat-rooms']}
];
const bar=[['/','Subjects'],['/tasks','Tasks'],['/timetable','Timetable'],['/flashcards','Flashcards'],['/past-papers','Past Papers'],['/tests-and-exams','Exams']] as const;

export function SubjectsNav(props:Props){
 const nav=useDesignNav(props);
 const onBar=bar.some(([href])=>href===nav.current);
 return <><header className="design-nav subjects-nav">
  <span className="subjects-brand">{site.brand}</span>
  <nav aria-label="Main navigation">
   {bar.map(([href,text])=>{const entry=nav.find(href);return entry&&nav.link(entry,text);})}
   <button type="button" aria-haspopup="dialog" data-current={!onBar||undefined} onClick={nav.openMenu}><Icon name="grid"/><span>All pages</span>{nav.unread&&<i className="design-dot" aria-label="Unread activity"/>}</button>
  </nav>
  <div className="subjects-actions">{nav.actions}</div>
 </header>{nav.menu(groups,'Subjects')}{nav.panel}</>;
}
