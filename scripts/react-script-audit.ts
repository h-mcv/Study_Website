import {relative,isAbsolute} from 'node:path';
import type {Plugin} from 'vite';
/** Build-graph evidence, not an extension count over unused rollback files.
 * Third-party dependencies and generated bundler virtual modules are excluded.
 * First-party raw JS imports must be deliberately reviewed during migration. */
export function firstPartyScriptPath(root:string,id:string):string|null{
 if(id.startsWith('\0')||id.includes('/node_modules/')||id.includes('\\node_modules\\'))return null;
 const file=id.split('?')[0];if(!file||!isAbsolute(file))return null;
 const path=relative(root,file).replaceAll('\\','/');
 if(path.startsWith('../')||path==='..'||isAbsolute(path)||!(/\.(?:[cm]?js|jsx)$/i).test(path))return null;
 return path;
}
export function applicationScriptAudit(root:string,requireNative=false):Plugin{
 const found=new Map<string,string>();
 return {name:'study-native-script-audit',apply:'build',
 buildStart(){found.clear();},
 moduleParsed(module){const path=firstPartyScriptPath(root,module.id);if(path)found.set(path,module.id);},
 generateBundle(){
  const scripts=[...found.keys()].sort();
  const importers=Object.fromEntries(scripts.map(path=>{const info=this.getModuleInfo(found.get(path)!);return [path,[...new Set([...(info?.importers??[]),...(info?.dynamicImporters??[])])].map(id=>id.startsWith(root)?relative(root,id).replaceAll('\\\\','/'):id).sort()];}));
  const report={firstPartyJavaScriptDependencies:scripts,importers,complete:scripts.length===0};
  this.emitFile({type:'asset',fileName:'react-script-audit.json',source:JSON.stringify(report,null,2)+'\n'});
  console.log('React first-party JavaScript dependencies: '+scripts.length+(scripts.length?' — '+scripts.join(', '):''));
  if(scripts.length)console.log('React JavaScript importers: '+JSON.stringify(importers));
  if(requireNative&&scripts.length)throw Error('React release must not include first-party JavaScript modules: '+scripts.join(', '));
 }
 };
}
