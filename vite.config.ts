import { fileURLToPath } from 'node:url';
import {buildControlReference,renderControlReference} from './scripts/website-control-reference.ts';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import {reactStartupReport} from './scripts/react-startup-report.ts';
import {applicationScriptAudit} from './scripts/react-script-audit.ts';
import { previewMobileAssets } from './scripts/preview-mobile-assets.ts';
import sites from './config/site-variants.json' with { type: 'json' };
import { isWorkspaceRoute, workspaceRoutes } from './preview/src/workspace-routes.ts';
import { isPreviewTool, previewTools, previewToolPath, toolAvailable, type PreviewTool } from './preview/src/tools.ts';

const fromRoot = (location: string) => fileURLToPath(new URL(location, import.meta.url));

export default defineConfig(({ command }) => {
  const variant = (process.env.SITE_VARIANT || 'hub').trim().toLowerCase();
  if (!Object.hasOwn(sites, variant)) {
    throw new Error('Set SITE_VARIANT to exactly one of: lc, jc, hub.');
  }
  const site = sites[variant as keyof typeof sites];
  const productionCandidate=process.env.STUDY_REACT_PRODUCTION_CANDIDATE==='1';
  const releaseBuild=process.env.STUDY_REACT_RELEASE_BUILD==='1';
  if(releaseBuild&&(command!=='build'||process.env.STUDY_DESIGN_PREVIEW==='1'||process.env.VITE_STUDY_STAGING_PUBLIC_KEY||variant!=='hub'&&!productionCandidate))throw Error('Release packaging requires explicit production account configuration for LC/JC, no staging key, and a compiled build.');
  const productionKey=process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY||'';
  if(productionCandidate){
    if(command!=='build'||variant==='hub'||process.env.STUDY_DESIGN_PREVIEW==='1'||process.env.VITE_STUDY_STAGING_PUBLIC_KEY||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(productionKey))
      throw new Error('Production candidate requires an explicit LC or JC build, a publishable production key, and no staging or design configuration.');
  }else if(productionKey)throw new Error('Production key requires STUDY_REACT_PRODUCTION_CANDIDATE=1.');
  const designPreview = variant !== 'hub' && (command === 'serve' || process.env.STUDY_DESIGN_PREVIEW === '1');

  const controlReference=variant==='hub'?[]:buildControlReference(fromRoot('./preview/src')).filter(row=>variant==='lc'||!row.lcOnly);
  const controlManual:Plugin={name:'study-website-control-reference',generateBundle(){if(variant!=='hub')this.emitFile({type:'asset',fileName:'website-control-reference.md',source:renderControlReference(controlReference)});}};
  return {
    root: fromRoot('./preview/'),
    appType: 'mpa',
    publicDir: false,
    plugins: [{
      name: 'study-preview-metadata',
      transformIndexHtml(html, context) {
        const mobile = context.path.startsWith('/mobile/') || context.filename.endsWith('/mobile/index.html');
        const slug = /\/tools\/([^/]+)\.html$/.exec(context.filename)?.[1];
        const workspaceSlug=/\/([^/]+)\.html$/.exec(context.filename)?.[1];
        const tool = isPreviewTool(slug) ? previewTools[slug]
          : isPreviewTool(workspaceSlug)?previewTools[workspaceSlug]
          : isWorkspaceRoute(workspaceSlug)?workspaceRoutes[workspaceSlug].label
          : context.filename.endsWith('/design-system/index.html') ? 'Design system' : '';
        const title = tool ? `${tool} | ${site.brand} Preview` : `${site.brand} ${mobile ? 'Mobile ' : ''}Preview`;
        // A tiny synchronous, presentation-only bootstrap runs before the React bundle.
        // Generated reference and tool pages inherit this from their compiled shells.
        const bootstrap=variant!=='hub'&&process.env.STUDY_PARITY_SHELL==='1'
          ? '<script id="study-appearance-bootstrap">(function(){try{var p=JSON.parse(localStorage.getItem('+JSON.stringify('study-appearance-v1:'+variant)+')||"null");if(!p||["light","dark","color"].indexOf(p.theme)<0)return;var root=document.documentElement;root.style.colorScheme=p.theme==="dark"?"dark":"light";root.style.backgroundColor=p.theme==="dark"?"#151521":p.theme==="color"&&/^#[0-9a-f]{6}$/i.test(p.background) ? p.background : "#f5f5fb";root.style.color=p.theme==="dark"?"#f5f4fb":"#222238";}catch(e){}})();</script>'
          : '';
        return html.replace('<!-- study-preview-title -->', bootstrap+`<title>${title}</title>`);
      }
    }, react(),controlManual,reactStartupReport(),applicationScriptAudit(fromRoot('./'),releaseBuild||process.env.STUDY_REQUIRE_NATIVE_SCRIPTS==='1'),previewMobileAssets(variant as keyof typeof sites,site.brand,releaseBuild)],
    define: {
      __STUDY_CONTROL_REFERENCE__: JSON.stringify(controlReference),
      __STUDY_SITE_VARIANT__: JSON.stringify(variant),
      __STUDY_PARITY_SHELL__: JSON.stringify(process.env.STUDY_PARITY_SHELL==='1'),
      __STUDY_DESIGN_PREVIEW__: JSON.stringify(designPreview),
      __STUDY_PRODUCTION_CANDIDATE__: JSON.stringify(productionCandidate),
      __STUDY_RELEASE_BUILD__: JSON.stringify(releaseBuild),
      __STUDY_PRODUCTION_PUBLIC_KEY__: JSON.stringify(productionCandidate?productionKey:'')
    },
    build: {
      outDir: fromRoot('./dist-preview/'),
      emptyOutDir: true,
      rolldownOptions: {
        input: variant === 'hub'
          ? fromRoot('./preview/index.html')
          : [fromRoot('./preview/index.html'), fromRoot('./preview/mobile/index.html'),
            ...Object.keys(previewTools).filter(tool=>toolAvailable(tool as PreviewTool,variant)).map(tool => fromRoot(`./preview${previewToolPath(tool as PreviewTool)}.html`)),
            ...Object.keys(workspaceRoutes).filter(route=>!('lcOnly' in workspaceRoutes[route as keyof typeof workspaceRoutes])||variant==='lc').map(route=>fromRoot(`./preview/${route}.html`)),
            ...(designPreview ? [fromRoot('./preview/design-system/index.html')] : [])]
      }
    }
  };
});
