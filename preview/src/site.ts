import variants from '../../config/site-variants.json';

export type SiteVariant = keyof typeof variants;
export type Surface = 'web' | 'mobile';

declare const __STUDY_SITE_VARIANT__: SiteVariant;

export const variant = __STUDY_SITE_VARIANT__;
export const site = variants[variant];
export const studySites = [variants.lc, variants.jc];
export const publicSiteOrigins = Object.values(variants).map(site => site.origin);
