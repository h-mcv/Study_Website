import {LegacyDashboard} from '../parity/LegacyDashboard';
import {useDesign} from './preference';
import type {DashboardProps} from './dashboard-shared';
import {LineHome} from './line/LineHome';
import {PaperHome} from './paper/PaperHome';
import {SummitHome} from './summit/SummitHome';

/** The home screen of whichever design is chosen. All four read and save the same data. */
export function Dashboard(props:DashboardProps){
 const design=useDesign();
 const Home=design==='line'?LineHome:design==='paper'?PaperHome:design==='summit'?SummitHome:LegacyDashboard;
 return <Home {...props}/>;
}
