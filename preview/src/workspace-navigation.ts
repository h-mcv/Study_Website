import { isWorkspaceRoute, workspaceRoutes, type WorkspaceRoute } from './workspace-routes.ts';

export type CoreLocation={workspace:WorkspaceRoute|null};
export function coreWorkspace(workspace:WorkspaceRoute|null,variant:string){
 if(variant==='hub')return false;
 if(workspace===null)return true;
 const route=workspaceRoutes[workspace];
 return (!('lcOnly' in route)||variant==='lc')&&['planner','backup','account','assistant','games','formula'].includes(route.kind);
}
export function resolveCoreLocation(path:string,variant:string):CoreLocation|null{
 if(variant==='hub')return null;
 if(path==='/'||path==='/index.html')return {workspace:null};
 const slug=/^\/([a-z0-9-]+)\/?$/.exec(path)?.[1];
 return isWorkspaceRoute(slug)&&coreWorkspace(slug,variant)?{workspace:slug}:null;
}
export function coreTitle(workspace:WorkspaceRoute|null,brand:string){
 return workspace?workspaceRoutes[workspace].label+' | '+brand+' Preview':brand+' Preview';
}
