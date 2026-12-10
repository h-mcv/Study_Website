export type MobileBrand='lc'|'jc';
export type MobileManifestMode='preview'|'installed';

/** An isolated preview deliberately has a different app ID. An explicitly
 * approved installed-app release must preserve the existing origin-relative ID,
 * start URL and scope; a change of origin still requires manual reinstallation.
 */
export function createMobileManifest(variant:MobileBrand,mode:MobileManifestMode){
 if(variant!=='lc'&&variant!=='jc')throw new Error('Unsupported mobile brand.');
 if(mode!=='preview'&&mode!=='installed')throw new Error('Explicit mobile install mode required.');
 const brand=variant==='lc'?'StudyLC':'StudyJC';
 return {
  id:mode==='installed'?'/mobile/':'/mobile/react-preview',
  name:mode==='installed'?brand:brand+' Flashcards Preview',
  short_name:brand,
  start_url:'/mobile/',
  scope:'/mobile/',
  display:'standalone',
  background_color:'#ffffff',
  theme_color:variant==='lc'?'#2e63f6':'#107e71',
  icons:[192,512].map(size=>({src:'/mobile/icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any'}))
 };
}
