import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {Closet} from '../../../preview/src/features/rewards/Closet';
import {applyClosetCommand,type ClosetCommand} from '../../../preview/src/features/rewards/closet-model';
import {type LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
let saved:LegacyStudySnapshot={settings:{},coins:100,unlockedExpressions:[],unlockedColors:['classic'],tasks:[{id:'unchanged'}]};
export function read(){return saved;}
function App(){const [snapshot,setSnapshot]=useState(saved);async function save(command:ClosetCommand){const result=applyClosetCommand(saved,command);if('error' in result)return false;saved=result.snapshot;setSnapshot(saved);return true;}return <Closet snapshot={snapshot} save={save}/>;}
createRoot(document.getElementById('app')!).render(<App/>);
