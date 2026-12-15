import {gzipSync} from 'node:zlib';
import type {Plugin} from 'vite';
/** Report the static JS dependency closure for each entry separately from deferred routes.
 * This measures bytes, not browser execution time or the installed mobile precache. */
export function reactStartupReport():Plugin{
 return {name:'study-react-startup-report',apply:'build',generateBundle(_options,bundle){
  const entries:Record<string,{files:string[];bytes:number;gzipBytes:number}>={};
  for(const [name,item] of Object.entries(bundle)){
   if(item.type!=='chunk'||!item.isEntry)continue;
   const files=new Set<string>();let bytes=0,gzipBytes=0;
   function visit(file:string){
    if(files.has(file))return;
    const asset=bundle[file];if(!asset||asset.type!=='chunk')return;
    files.add(file);bytes+=Buffer.byteLength(asset.code);gzipBytes+=gzipSync(asset.code).length;
    for(const dependency of asset.imports)visit(dependency);
   }
   visit(name);entries[name]={files:[...files].sort(),bytes,gzipBytes};
  }
  const chunks=Object.values(bundle).filter(asset=>asset.type==='chunk').length;
  this.emitFile({type:'asset',fileName:'react-startup-report.json',source:JSON.stringify({entries,chunks,presentation:process.env.SITE_VARIANT==='hub'?'hub':process.env.STUDY_PARITY_SHELL==='1'?'legacy-parity':'preview'},null,2)+'\n'});
  for(const [name,entry] of Object.entries(entries))console.log('React initial JS '+name+': '+entry.bytes+' bytes / gzip '+entry.gzipBytes+' bytes ('+entry.files.length+' chunks)');
 }};
}
