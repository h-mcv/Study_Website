import {createRoot} from 'react-dom/client';
import {CommunityGuest} from '../../../preview/src/features/flashcards/Community';
import {ClosetGuest} from '../../../preview/src/features/rewards/Closet';
import {FeatureRequestsGuest} from '../../../preview/src/features/feedback/FeatureRequests';
import Sparky from '../../../preview/src/features/assistant/Sparky';
import MathsHelper from '../../../preview/src/features/assistant/MathsHelper';

const variant=new URLSearchParams(location.search).get('variant')==='jc'?'jc':'lc';
const originalUrl=variant==='jc'?'https://studyjc.vercel.app':'https://studylc.vercel.app';
const root=document.getElementById('root');
if(root)createRoot(root).render(<main className="sl-ui">
 <div aria-label="Community fixture"><CommunityGuest originalUrl={originalUrl}/></div>
 <div aria-label="Closet fixture"><ClosetGuest originalUrl={originalUrl}/></div>
 <div aria-label="Requests fixture"><FeatureRequestsGuest originalUrl={originalUrl}/></div>
 <div aria-label="Sparky fixture"><Sparky originalUrl={originalUrl}/></div>
 <div aria-label="Maths fixture"><MathsHelper originalUrl={originalUrl+'/maths-helper'} initialCourse={variant}/></div>
</main>);
