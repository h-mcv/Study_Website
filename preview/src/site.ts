import {pagesLive} from './pages-path';
import variants from '../../config/site-variants.json';

export type SiteVariant = keyof typeof variants;
export type Surface = 'web' | 'mobile';

declare const __STUDY_SITE_VARIANT__: SiteVariant;
declare const __STUDY_DESIGN_PREVIEW__: boolean;
declare const __STUDY_RELEASE_BUILD__: boolean;

export const variant = __STUDY_SITE_VARIANT__;
export const site = variants[variant];
export const studySites = [variants.lc, variants.jc];
export const publicSiteOrigins = Object.values(variants).map(site => site.origin);
export const designPreview = __STUDY_DESIGN_PREVIEW__ && !publicSiteOrigins.includes(window.location.origin);

// The separately gated release build is live only on its own canonical origin.
export const liveRelease=typeof __STUDY_RELEASE_BUILD__!=='undefined'&&__STUDY_RELEASE_BUILD__&&(window.location.origin===site.origin||(variant==='lc'&&pagesLive));

// Explicit parity checkpoint; existing preview and production builds remain unchanged by default.
declare const __STUDY_PARITY_SHELL__:boolean;
export const parityShell=typeof __STUDY_PARITY_SHELL__!=='undefined'&&__STUDY_PARITY_SHELL__&&variant!=='hub';
