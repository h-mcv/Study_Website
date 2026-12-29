/** Exam Paper: the menu is the booklet's thumb tabs, split into sections. */
import {Icon,NavigationBadges,navigationState,useNavigationSearch,type Props} from '../../parity/LegacyNavigation';
import {site,variant} from '../../site';
import {navigationGroups} from '../DesignNavigation';

const sections={today:['A','Today'],study:['B','Study'],exams:['C','Exams'],more:['D','Extras']} as const;
export function PaperNav(props:Props){
 const {mode,onNavigate,onSettings,socialBadges,helloUnread}=props;
 const {visible,current}=navigationState(props),search=useNavigationSearch(props);
 return <><aside className="design-nav paper-nav" data-compact={mode==='collapsed'}>
  <div className="paper-brand"><strong>{site.brand}</strong><span>{variant==='jc'?'Junior Cycle':'Leaving Certificate'}</span></div>
  <nav aria-label="Main navigation">{navigationGroups(visible).map(group=><div key={group.id} className="paper-tabs">
   <span className="paper-section-name" aria-hidden="true"><b>{sections[group.id][0]}</b> {sections[group.id][1]}</span>
   {group.items.map(([href,icon,label])=><a key={href} href={href} aria-label={label} aria-current={current===href?'page':undefined} onClick={onNavigate}><Icon name={icon}/><span>{label}</span><NavigationBadges href={href} socialBadges={socialBadges} helloUnread={helloUnread}/></a>)}
  </div>)}</nav>
  <div className="paper-actions">
   <button ref={search.searchButton} type="button" onClick={search.openSearch} aria-label="Search"><Icon name="search"/><span>Search</span></button>
   <button type="button" onClick={onSettings} aria-label="Settings"><Icon name="settings"/><span>Settings</span></button>
  </div>
 </aside>{search.panel}</>;
}
