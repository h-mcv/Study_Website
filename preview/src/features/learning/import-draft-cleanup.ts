const families=['indexed-import-v1','private-import-v1','question-import-v1'] as const;
type DraftStorage=Pick<Storage,'length'|'key'|'removeItem'>;
/** Remove only local import drafts belonging to this precise owner key.
 * Backup replacement discards drafts belonging to the replaced local planner;
 * source removal discards only drafts attached to the removed material. */
export function clearImportDrafts(storage:DraftStorage,ownerKey:string,materialId?:string){
 if(!ownerKey||ownerKey.length>600)return false;
 try{
  const prefixes=families.map(f=>ownerKey+':'+f+':');
  const keys:string[]=[];
  if(materialId!==undefined){keys.push(...prefixes.map(prefix=>prefix+encodeURIComponent(materialId)));}
  else for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&prefixes.some(prefix=>key.startsWith(prefix)))keys.push(key);}
  let ok=true;for(const key of keys)try{storage.removeItem(key);}catch{ok=false;}
  return ok;
 }catch{return false;}
}
