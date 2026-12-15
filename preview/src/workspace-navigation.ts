import { isWorkspaceRoute, workspaceRoutes, type WorkspaceRoute } from './workspace-routes.ts';

export type CoreLocation={workspace:WorkspaceRoute|null};
export function coreWorkspace(workspace:WorkspaceRoute|null,variant:string,parity=false){
 if(variant==='hub')return false;
 if(workspace===null)return true;
 const route=workspaceRoutes[workspace];
 return (!('lcOnly' in route)||variant==='lc')&&(['planner','backup','account','assistant','games','formula'].includes(route.kind)||parity&&['papers','tools','exam-prep'].includes(route.kind));
}
export function resolveCoreLocation(path:string,variant:string,parity=false):CoreLocation|null{
 if(variant==='hub')return null;
 if(path==='/'||path==='/index.html')return {workspace:null};
 const slug=/^\/([a-z0-9-]+)\/?$/.exec(path)?.[1];
 return isWorkspaceRoute(slug)&&coreWorkspace(slug,variant,parity)?{workspace:slug}:null;
}
export function coreTitle(workspace:WorkspaceRoute|null,brand:string){
 return workspace?workspaceRoutes[workspace].label+' | '+brand+' Preview':brand+' Preview';
}

/** Legacy study-prep links now land on the native practice workspace. */
export type PracticeSection='today'|'mistakes'|'syllabus'|'readiness';
export function practiceSectionFor(workspace:WorkspaceRoute|null,search:string):PracticeSection|null{
 const section=new URLSearchParams(search).get('section');
 if(workspace==='study'&&(section==='today'||section==='mistakes'))return section;
 if(workspace==='classes'&&section==='syllabus')return section;
 if(workspace==='insights'&&section==='readiness')return section;
 return null;
}
export function paperSectionFor(search:string):'papers'|'questions'|'marking'|'ai-marking'{
 const section=new URLSearchParams(search).get('section');
 if(section==='marking'||section==='ai-marking')return 'ai-marking';
 if(section==='results')return 'marking';
 if(section==='questions'||section==='mock')return 'questions';
 return 'papers';
}
