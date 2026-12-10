import {readDate} from '../planner/planner-model.ts';
// Confirmed against https://www.cao.ie/help_files/fees.php on 2026-12-10.
// Dates are cycle-specific. Do not extrapolate deadlines to unverified years.
export const caoDeadlineSource='https://www.cao.ie/help_files/fees.php';
export const caoDeadlines2027=[
 {date:'2027-01-20',label:'Discounted online application closes',hard:false},
 {date:'2027-02-01',label:'Normal application closes',hard:true},
 {date:'2027-05-01',label:'Late online application closes',hard:true},
 {date:'2027-07-01',label:'Change of Mind closes',hard:true}
] as const;
export function upcomingCaoDeadlines(today:string){
 return readDate(today)?caoDeadlines2027.filter(d=>d.date>=today):[];
}
