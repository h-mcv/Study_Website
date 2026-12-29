/** Summit: a trail-marker dock along the foot of the map. */
import {Icon,NavigationBadges,navigationState,useNavigationSearch,type Props} from '../../parity/LegacyNavigation';
import {site} from '../../site';
import {navigationGroups} from '../DesignNavigation';

export function SummitNav(props:Props){
 const {mode,onNavigate,onSettings,socialBadges,helloUnread}=props;
 const {visible,current}=navigationState(props),search=useNavigationSearch(props);
 return <>
  <span className="summit-brand"><svg viewBox="0 0 40 28" aria-hidden="true"><path d="M1 27 15 4l7 11 4-6 13 18z"/><path className="summit-snow" d="m15 4 4.6 7.2-3 2-2.200-2.400-2.800 2.800z"/></svg>{site.brand}</span>
  <div className="design-nav summit-dock" data-compact={mode==='collapsed'}>
   <nav aria-label="Main navigation">{navigationGroups(visible).map(group=><div key={group.id} className="summit-group" data-group={group.id}>
    {group.items.map(([href,icon,label])=><a key={href} href={href} aria-label={label} aria-current={current===href?'page':undefined} onClick={onNavigate}><b aria-hidden="true"><Icon name={icon}/></b><span>{label}</span><NavigationBadges href={href} socialBadges={socialBadges} helloUnread={helloUnread}/></a>)}
   </div>)}</nav>
   <div className="summit-actions">
    <button ref={search.searchButton} type="button" onClick={search.openSearch} aria-label="Search"><Icon name="search"/><span>Search</span></button>
    <button type="button" onClick={onSettings} aria-label="Settings"><Icon name="settings"/><span>Settings</span></button>
   </div>
  </div>
  {search.panel}
 </>;
}
