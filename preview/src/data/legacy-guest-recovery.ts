import {readLegacyStudyStorage} from './legacy-storage.ts';
import type {LegacyStudySnapshot} from './legacy-snapshot.ts';

export type GuestLegacyReview={snapshot:LegacyStudySnapshot;fingerprint:string};
type GuestLegacyRead={status:'ready';review:GuestLegacyReview}|{status:'absent'|'foreign-cache'|'invalid'|'unavailable'|'changed'};
/** Review only the original unsigned device state. Never inspect a marked
 * account's data as guest or infer that a cloud revision belongs to a guest. */
export function readLegacyGuestReview(storage:Pick<Storage,'getItem'>):GuestLegacyRead{
 const source=readLegacyStudyStorage(storage,null);
 if(source.status!=='ready')return {status:source.status==='other-account'?'foreign-cache':source.status==='absent'?'absent':source.status==='changed-during-read'?'changed':source.status==='unavailable'?'unavailable':'invalid'};
 if(source.sync.ownerId!==null||source.sync.cloudRevision!==null)return {status:'invalid'};
 return {status:'ready',review:{snapshot:source.snapshot,fingerprint:JSON.stringify([source.sync,source.snapshot])}};
}
/** Called inside the new guest repository's expected-empty CAS. The original
 * storage is read again, never written or deleted; preserve every JSON field. */
export function restoreLegacyGuestSnapshot(storage:Pick<Storage,'getItem'>,review:GuestLegacyReview,current:LegacyStudySnapshot){
 if(Object.keys(current).some(key=>key!=='settings')||Object.keys(current.settings).length)return {error:'The browser planner is not empty. Export and review both copies instead.'};
 const source=readLegacyGuestReview(storage);
 if(source.status!=='ready'||source.review.fingerprint!==review.fingerprint)return {error:'The original browser copy changed or is no longer available. Review it again.'};
 return {snapshot:structuredClone(source.review.snapshot)};
}
