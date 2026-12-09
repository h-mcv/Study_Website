import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {AiCardImport} from '../../../preview/src/features/flashcards/AiCardImport';
import {type createStudyAiJson} from '../../../preview/src/data/study-ai-json';
import {type ReviewedCard} from '../../../preview/src/features/flashcards/ai-card-generation';
let requests=0,saved:ReviewedCard[]=[];
export const inspect=()=>({requests,saved:structuredClone(saved)});
const request:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{
 requests++;
 if(signal?.aborted)return {status:'cancelled'};
 if(input.text.includes('invalid response'))return {status:'invalid-response'};
 const value=decode({cards:[{front:'What is acceleration?',back:'Rate of change of velocity.'},{front:'What is mass?',back:'Amount of matter.'}]});
 return value===undefined?{status:'invalid-response'}:{status:'ready',value};
};
function Fixture(){
 const [closed,setClosed]=useState(false);
 return closed?<p>Import closed</p>:<AiCardImport request={request} save={async cards=>{saved=cards;return true;}} close={()=>setClosed(true)}/>;
}
export function mount(container:HTMLElement){createRoot(container).render(<Fixture/>);}
