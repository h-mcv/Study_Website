import {LegacyDashboard} from '../parity/LegacyDashboard';
import {useDesign} from './preference';
import type {DashboardProps} from './dashboard-shared';
import {NextHome} from './next/NextHome';
import {DayHome} from './day/DayHome';
import {SubjectsHome} from './subjects/SubjectsHome';

/** The home screen of whichever design is chosen. All four read and save the same data. */
export function Dashboard(props:DashboardProps){
 const design=useDesign();
 const Home=design==='next'?NextHome:design==='day'?DayHome:design==='subjects'?SubjectsHome:LegacyDashboard;
 return <Home {...props}/>;
}
