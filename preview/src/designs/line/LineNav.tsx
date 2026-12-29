/** Departures: the menu is a line map, and every destination is a station. */
import {Icon,NavigationBadges,navigationState,useNavigationSearch,type Props} from '../../parity/LegacyNavigation';
import {site} from '../../site';
import {navigationGroups} from '../DesignNavigation';
import {dayNames,shortDate,time24,useMinuteOfDay} from '../dashboard-shared';
import {dateKey} from '../../features/exam-prep/prep-model';
import {weekday} from '../../features/planner/planner-model';

const lineNames={today:'Today line',study:'Study line',exams:'Exam line',more:'Leisure & tools'};
export function LineNav(props:Props){
 const {mode,onNavigate,onSettings,socialBadges,helloUnread}=props;
 const {visible,current}=navigationState(props),search=useNavigationSearch(props);
 const now=useMinuteOfDay(),today=dateKey();
 return <><header className="design-nav line-nav" data-compact={mode==='collapsed'}>
  <div className="line-bar">
   <span className="line-brand"><span className="line-roundel" aria-hidden="true"/>{site.brand}</span>
   <span className="line-clock"><strong>{time24(now)}</strong> {dayNames[weekday(today)]} {shortDate(today)}</span>
   <div className="line-actions">
    <button ref={search.searchButton} type="button" onClick={search.openSearch} aria-label="Search"><Icon name="search"/><span>Search</span></button>
    <button type="button" onClick={onSettings} aria-label="Settings"><Icon name="settings"/><span>Settings</span></button>
   </div>
  </div>
  <nav className="line-map" aria-label="Main navigation">{navigationGroups(visible).map(group=><div key={group.id} className="line-track" data-line={group.id} style={{flexGrow:group.items.length}}>
   <span className="line-name" aria-hidden="true">{lineNames[group.id]}</span>
   <ul>{group.items.map(([href,,label])=><li key={href}><a href={href} aria-label={label} aria-current={current===href?'page':undefined} onClick={onNavigate}><i aria-hidden="true"/><span>{label}</span><NavigationBadges href={href} socialBadges={socialBadges} helloUnread={helloUnread}/></a></li>)}</ul>
  </div>)}</nav>
 </header>{search.panel}</>;
}
