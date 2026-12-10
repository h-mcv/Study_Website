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
export function applicationScriptAudit(root:string):Plugin{
 const found=new Set<string>();
 return {name:'study-native-script-audit',apply:'build',
 buildStart(){found.clear();},
 moduleParsed(module){const path=firstPartyScriptPath(root,module.id);if(path)found.add(path);},
 generateBundle(){
  const scripts=[...found].sort();
  const report={firstPartyJavaScriptDependencies:scripts,complete:scripts.length===0};
  this.emitFile({type:'asset',fileName:'react-script-audit.json',source:JSON.stringify(report,null,2)+'\n'});
  console.log('React first-party JavaScript dependencies: '+scripts.length+(scripts.length?' — '+scripts.join(', '):''));
 }
 };
}
