import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import sites from './config/site-variants.json' with { type: 'json' };

const fromRoot = (location: string) => fileURLToPath(new URL(location, import.meta.url));

export default defineConfig(() => {
  const variant = (process.env.SITE_VARIANT || 'hub').trim().toLowerCase();
  if (!Object.hasOwn(sites, variant)) {
    throw new Error('Set SITE_VARIANT to exactly one of: lc, jc, hub.');
  }
  const site = sites[variant as keyof typeof sites];

  return {
    root: fromRoot('./preview/'),
    appType: 'mpa',
    publicDir: false,
    plugins: [{
      name: 'study-preview-metadata',
      transformIndexHtml(html, context) {
        const mobile = context.path.startsWith('/mobile/') || context.filename.endsWith('/mobile/index.html');
        const tool = context.filename.endsWith('/tools/matrix-calculator.html') ? 'Matrix calculator'
          : context.filename.endsWith('/tools/graph-plotter.html') ? 'Graph plotter' : '';
        const title = tool ? `${tool} | ${site.brand} Preview` : `${site.brand} ${mobile ? 'Mobile ' : ''}Preview`;
        return html.replace('<!-- study-preview-title -->', `<title>${title}</title>`);
      }
    }, react()],
    define: {
      __STUDY_SITE_VARIANT__: JSON.stringify(variant)
    },
    build: {
      outDir: fromRoot('./dist-preview/'),
      emptyOutDir: true,
      rolldownOptions: {
        input: variant === 'hub'
          ? fromRoot('./preview/index.html')
          : [fromRoot('./preview/index.html'), fromRoot('./preview/mobile/index.html'),
            fromRoot('./preview/tools/matrix-calculator.html'), fromRoot('./preview/tools/graph-plotter.html')]
      }
    }
  };
});
