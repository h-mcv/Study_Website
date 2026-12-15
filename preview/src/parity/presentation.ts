import {createContext} from 'react';
import type {SetupTourPath} from '../features/account/setup-assistant';
import type {LandingAuthMode} from './LegacyLanding';
export type ParityIdentity={status:'loading'|'guest'|'account'|'recovery'|'unavailable';yearGroup:string;firstName:string;subjectNames?:readonly string[]};
export type ParitySocialBadges={chat:number;games:number};
export type ParityPresentation={identity:ParityIdentity;reportIdentity:(value:ParityIdentity)=>void;authMode:LandingAuthMode|null;authVisible:boolean;searchOpen?:boolean;onCloseSearch?:()=>void;onSearchAdmin?:()=>void;onSearchSubject?:(id:string)=>void;searchedSubject?:{id:string}|null;navigateSetupTour?:(path:SetupTourPath)=>boolean;settingsOpen?:boolean;onCloseSettings?:()=>void;reportSocialBadges?:(value:ParitySocialBadges)=>void;reportHelloUnread?:(value:number|null)=>void};
export const initialIdentity:ParityIdentity={status:'loading',yearGroup:'',firstName:''};
export const ParityContext=createContext<ParityPresentation|null>(null);
