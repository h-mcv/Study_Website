import {useMemo} from 'react';
import {createPublicAnnouncements} from '../../data/announcements';
import type {StudyAccountConfig} from '../../data/account-config';
import type {StudySessionState} from '../../data/study-session';
import {Announcements} from './Announcements';

const guest:StudySessionState={status:'guest',local:{status:'absent'}};
const settings:Record<string,unknown>={};
/** No account client, cached session or study state is accessed on a public route. */
export function PublicAnnouncements({config,canPopup=true,transport=fetch}:{config:StudyAccountConfig;canPopup?:boolean;transport?:typeof fetch}){
 const reader=useMemo(()=>createPublicAnnouncements(config,transport),[config,transport]);
 return <Announcements session={guest} reader={reader} settings={settings} canPopup={canPopup}/>;
}
