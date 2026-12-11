import { useState, type MouseEvent,type ReactNode } from 'react';
import { Button, TextInput } from './controls';
import { workspaceRoutes, toolGroups, legacyRoutes, type WorkspaceRoute } from '../workspace-routes';
import { previewTools, previewToolPath, toolAvailable, type PreviewTool } from '../tools';
import { designPreview, site, variant } from '../site';

export function SidebarFrame({mode,children}:{mode:'hover'|'expanded'|'collapsed';children:ReactNode}){
 const [manual,setManual]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
 const open=mode==='expanded'||manual||mode==='hover'&&(hovered||focused);
 return <div className="account-sidebar-frame" data-open={open} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)}>
  {mode!=='expanded'&&<Button variant="outline" aria-expanded={open} aria-controls="account-sidebar-content" onClick={()=>{if(mode==='hover'&&hovered&&!manual){setHovered(false);return;}setManual(v=>!v);}}>{open?'Hide navigation':'Show navigation'}</Button>}
  <div id="account-sidebar-content" hidden={!open} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>{children}</div>
 </div>;
}

export function ApplicationNavigation({mobile,tool,workspace,onNavigate,onOpenAdmin}:{mobile:boolean;tool:PreviewTool|null;workspace:WorkspaceRoute|null;onNavigate?:(event:MouseEvent<HTMLAnchorElement>)=>void;onOpenAdmin?:()=>void}){
 const [query,setQuery]=useState('');
 const search=query.trim().toLocaleLowerCase();
 return <nav className="preview-nav app-sidebar" aria-label="Preview">
   <div className="app-nav-group">
    <span className="app-nav-caption">Workspace</span>
    <a href="/" onClick={onNavigate} aria-current={!mobile&&!tool&&!workspace?'page':undefined}>Web</a>
    <a href="/mobile/" onClick={onNavigate} aria-current={mobile?'page':undefined}>Mobile</a>
    {Object.entries(workspaceRoutes).filter(([,item])=>!('lcOnly' in item)||variant==='lc').map(([id,item])=><a key={id} href={'/'+id} onClick={onNavigate} aria-current={workspace===id?'page':undefined}>{item.label}</a>)}
    {designPreview&&<a href="/design-system/" onClick={onNavigate}>Design system</a>}
   </div>
   <div className="app-nav-group">
    <TextInput label="Find a study tool" type="search" value={query} onChange={event=>setQuery(event.target.value)} onClear={()=>setQuery('')}/>
    {search==='admin'&&onOpenAdmin&&<Button variant="outline" onClick={()=>{setQuery('');onOpenAdmin();}}>Open admin dashboard</Button>}
    {toolGroups.map(group=>{
      const slugs=group.slugs.filter(slug=>toolAvailable(slug,variant)&&previewTools[slug].toLocaleLowerCase().includes(search));
      return slugs.length>0?<div key={group.label} className="app-nav-group">
       <span className="app-nav-caption">{group.label}</span>
       {slugs.map(slug=><a key={slug} href={previewToolPath(slug)} onClick={onNavigate} aria-current={tool===slug?'page':undefined}>{previewTools[slug]}</a>)}
      </div>:null;
    })}
    {search&&!(search==='admin'&&onOpenAdmin)&&!'maths helper'.includes(search)&&!Object.entries(previewTools).some(([slug,label])=>toolAvailable(slug as PreviewTool,variant)&&label.toLocaleLowerCase().includes(search))&&<p role="status">No matching study tools.</p>}
   </div>
   {legacyRoutes.length>0&&<div className="app-nav-group app-legacy-links">
    <span className="app-nav-caption">Still on the original site</span>
    {legacyRoutes.filter(item=>!('lcOnly' in item)||variant==='lc').map(item=><a key={item.path} href={site.origin+item.path}>{item.label} <span aria-label="Original website">↗</span></a>)}
    <span className="sl-help">These links leave the preview. Production data is not connected here.</span>
   </div>}
 </nav>;
}

export function ToolDirectory(){
 const [query,setQuery]=useState('');
 const q=query.trim().toLowerCase();
 return <section className="study-panel sl-stack" aria-label="Study tool directory">
  <TextInput label="Search tool directory" value={query} onChange={event=>setQuery(event.target.value)} type="search"/>
  {toolGroups.map(group=>{
   const matches=group.slugs.filter(slug=>toolAvailable(slug,variant)&&previewTools[slug].toLowerCase().includes(q));
   return matches.length>0?<section className="sl-stack" key={group.label}><h2>{group.label}</h2><div className="app-tool-grid">{matches.map(slug=><a className="app-tool-tile" key={slug} href={previewToolPath(slug)}><strong>{previewTools[slug]}</strong><span>Open tool →</span></a>)}</div></section>:null;
  })}
  {(!q||'maths helper'.includes(q))&&<section className="sl-stack"><h2>AI study assistant</h2><div className="app-tool-grid"><a className="app-tool-tile" href="/maths-helper"><strong>Maths Helper</strong><span>Open tutor →</span></a></div></section>}
  {q&&!'maths helper'.includes(q)&&!Object.entries(previewTools).some(([slug,label])=>toolAvailable(slug as PreviewTool,variant)&&label.toLowerCase().includes(q))&&<p role="status">No matching tools.</p>}
  {q&&<Button variant="outline" onClick={()=>setQuery('')}>Clear directory search</Button>}
 </section>;
}
