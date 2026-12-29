import {createContext} from 'react';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {createStudyAiJson} from '../../data/study-ai-json';
import type {PracticeRequest} from '../study/session-plan';
import type {MaterialFileStore} from './material-files';

/** What the material library needs from a signed-in account. */
export type MaterialServices={
 snapshot:LegacyStudySnapshot;
 save:(change:(current:LegacyStudySnapshot)=>{snapshot:LegacyStudySnapshot}|{error:string})=>Promise<boolean>;
 store:MaterialFileStore;
 request?:ReturnType<typeof createStudyAiJson>|undefined;
 /** Open Study Mode on a chosen set of questions. */
 practise?:((request:PracticeRequest)=>void)|undefined;
};
export const MaterialContext=createContext<MaterialServices|null>(null);
