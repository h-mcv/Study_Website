import {asLegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {reviewAdminPatch} from '../../data/admin-state-patch.ts';
import {applyAccountSchool} from './account-setup.ts';
export function reviewAdminSchool(state:unknown,revision:unknown,schoolId:string,now=new Date()){
 const snapshot=asLegacyStudySnapshot(state);if(!snapshot)return {status:'invalid' as const,message:'Load a readable saved account first.'};
 const changed=applyAccountSchool(snapshot,schoolId,now);
 if('error' in changed)return {status:'invalid' as const,message:changed.error};
 return reviewAdminPatch(snapshot,revision,'settings',JSON.stringify(changed.snapshot.settings));
}
