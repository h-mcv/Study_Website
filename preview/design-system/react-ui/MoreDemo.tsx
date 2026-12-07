import { useState } from 'react';
import { Switch, Slider } from '../../src/ui/controls';
import { EmptyState, Stack } from './layout';
import { ScatterChart, Heatmap, RadarChart, Treemap, Sankey, DataTable, DistributionChart, NormalCurve } from './advanced-charts';
import type { DataRow } from './advanced-charts';
import { Flowchart, MindMap, Timeline, NetworkEditor, Gantt, Calendar, Kanban, DecisionMatrix } from './planning';
import type { NetworkNode, BoardTask, Criterion } from './planning';

const SAMPLE_MARKS=[40,55,60,62,65,68,70,72,74,78,82,85,90,null];
export function MoreDemo({id}:{id:string}){
 const [selected,setSelected]=useState(''),[mode,setMode]=useState(false),[count,setCount]=useState(6),[month,setMonth]=useState('2027-01'),[date,setDate]=useState('2027-01-12');
 const [rows,setRows]=useState<DataRow[]>([{id:'1',cells:{subject:'Maths',mark:82}},{id:'2',cells:{subject:'Physics',mark:75}},{id:'3',cells:{subject:'Music',mark:null}},{id:'4',cells:{subject:'Economics',mark:90}}]);
 const [nodes,setNodes]=useState<NetworkNode[]>([{id:'a',label:'Recall',x:20,y:25},{id:'b',label:'Practice',x:75,y:25},{id:'c',label:'Feedback',x:50,y:75}]);
 const [edges,setEdges]=useState([{id:'e1',from:'a',to:'b'},{id:'e2',from:'b',to:'c'}]);
 const [tasks,setTasks]=useState<BoardTask[]>([{id:'a',title:'Review electricity',column:'todo',priority:'High'},{id:'b',title:'Past paper practice',column:'doing',due:'2027-01-15'},{id:'c',title:'Update notes',column:'done'}]);
 const [criteria,setCriteria]=useState<Criterion[]>([{id:'recall',label:'Recall',weight:60},{id:'exam',label:'Exam practice',weight:40}]);
 switch(id){
 case '22':return <Stack><Switch label="Show correlation" checked={mode} onChange={setMode}/><ScatterChart title="Synthetic experiment" showCorrelation={mode} points={[{id:'a',x:1,y:3,size:2,group:'A'},{id:'b',x:2,y:4,size:4,group:'A'},{id:'c',x:3,y:7,size:6,group:'B'},{id:'d',x:4,y:8,size:8,group:'B'},{id:'e',x:5,y:null,group:'B'}]}/></Stack>;
 case '23':return <Stack><Heatmap title="Illustrative topic results" rows={['Maths','Physics','Music']} columns={['Mon','Tue','Wed','Thu','Fri']} values={[[20,40,60,null,90],[0,30,70,80,40],[null,20,50,60,80]]} onSelect={(r,c)=>setSelected('Row '+(r+1)+', column '+(c+1))}/><p role="status">{selected}</p></Stack>;
 case '24':return <RadarChart title="Illustrative skill profiles" axes={['Recall','Application','Analysis','Accuracy','Timing']} series={[{id:'a',label:'Previous',values:[50,65,45,60,75]},{id:'b',label:'Current',values:[70,75,60,80,78]}]}/>;
 case '25':return <Treemap title="Example study time (minutes)" items={[{id:'a',label:'Maths',value:60,children:[{id:'a1',label:'Algebra',value:35},{id:'a2',label:'Calculus',value:25}]},{id:'b',label:'Physics',value:30},{id:'c',label:'Music',value:20}]}/>;
 case '26':return <Sankey title="Example learning paths" nodes={[{id:'a',label:'Revision',stage:0},{id:'b',label:'Recall',stage:1},{id:'c',label:'Practice',stage:1},{id:'d',label:'Feedback',stage:2}]} links={[{id:'1',from:'a',to:'b',value:30},{id:'2',from:'a',to:'c',value:60},{id:'3',from:'b',to:'d',value:30},{id:'4',from:'c',to:'d',value:60}]}/>;
 case '28':return <DataTable title="Synthetic assessment results" columns={[{id:'subject',label:'Subject'},{id:'mark',label:'Mark',editable:true}]} rows={rows} pageSize={2} onEdit={(row,col,value)=>setRows(rs=>rs.map(r=>r.id===row?{...r,cells:{...r.cells,[col]:value}}:r))}/>;
 case '29':return <Stack><Switch label="Box plot" checked={mode} onChange={setMode}/><Slider label="Bins" min={2} max={12} value={count} onChange={setCount}/><DistributionChart title="Synthetic mark distribution" values={SAMPLE_MARKS} bins={count} mode={mode?'box':'histogram'}/><NormalCurve mean={70} sd={10} lower={60} upper={80}/></Stack>;
 case '30':return <Stack><Switch label="Horizontal layout" checked={mode} onChange={setMode}/><Flowchart title="Revision decision" orientation={mode?'horizontal':'vertical'} nodes={[{id:'a',label:'Start',kind:'start'},{id:'b',label:'Remembered?',kind:'decision',description:'Recall without looking at your notes.'},{id:'c',label:'Practise',kind:'process'},{id:'d',label:'Review',kind:'process'}]} edges={[{id:'1',from:'a',to:'b'},{id:'2',from:'b',to:'c',label:'Yes'},{id:'3',from:'b',to:'d',label:'No'}]}/></Stack>;
 case '31':return <MindMap title="Physics concepts" root={{id:'a',label:'Mechanics',children:[{id:'b',label:'Motion',children:[{id:'c',label:'Velocity'},{id:'d',label:'Acceleration'}]},{id:'e',label:'Forces',description:'Interactions that change motion.'}]}}/>;
 case '32':return <Stack><Switch label="Horizontal timeline" checked={mode} onChange={setMode}/><Timeline title="Example revision plan" horizontal={mode} events={[{id:'1',label:'Recall',when:'Day 1',order:1,description:'Retrieve facts without notes.'},{id:'2',label:'Practice',when:'Day 3',order:3,description:'Attempt a new question.'},{id:'3',label:'Review',when:'Day 7',order:7,description:'Correct mistakes and revisit.'}]}/></Stack>;
 case '33':return <NetworkEditor title="Editable learning network" nodes={nodes} edges={edges} onMove={(id,x,y)=>setNodes(ns=>ns.map(n=>n.id===id?{...n,x,y}:n))} onConnect={(from,to)=>setEdges(es=>[...es,{id:crypto.randomUUID(),from,to}])} onRemove={id=>{setNodes(ns=>ns.filter(n=>n.id!==id));setEdges(es=>es.filter(e=>e.from!==id&&e.to!==id));}} onAdd={label=>setNodes(ns=>[...ns,{id:crypto.randomUUID(),label,x:50,y:50}])}/>;
 case '34':return <Stack><Gantt title="Example coursework roadmap" today="2027-01-12" tasks={[{id:'a',label:'Research',start:'2027-01-05',end:'2027-01-12',progress:80},{id:'b',label:'Draft',start:'2027-01-13',end:'2027-01-20',progress:30,dependsOn:['a']},{id:'c',label:'Review',start:'2027-01-21',end:'2027-01-24',progress:0,dependsOn:['b']}]} onSelect={setSelected}/><p role="status">{selected&&'Selected task: '+selected}</p></Stack>;
 case '35':return <Calendar title="Example planner" month={month} onMonthChange={setMonth} onSelect={setDate} selectedDate={date} events={[{id:'a',label:'Physics revision',date:'2027-01-12',start:'16:15',end:'17:00'},{id:'b',label:'Maths practice',date:'2027-01-12',start:'18:00'},{id:'c',label:'Essay deadline',date:'2027-01-15'}]}/>;
 case '36':return <Kanban title="Example task board" columns={[{id:'todo',label:'To do'},{id:'doing',label:'In progress'},{id:'done',label:'Done'}]} tasks={tasks} onMove={(id,column)=>setTasks(ts=>ts.map(t=>t.id===id?{...t,column}:t))}/>;
 case '37':return <DecisionMatrix title="Illustrative study methods" criteria={criteria} options={[{id:'a',label:'Flashcards',scores:{recall:90,exam:40}},{id:'b',label:'Past papers',scores:{recall:55,exam:95}}]} onWeightChange={(id,weight)=>setCriteria(cs=>cs.map(c=>c.id===id?{...c,weight}:c))}/>;
 default:return <EmptyState title="No demonstration"/>;
 }
}
