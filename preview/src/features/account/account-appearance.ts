import {readAccountPreferences,type AccountPreferences} from './account-preferences.ts';
import {readCloset} from '../rewards/closet-model.ts';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';

export type AccountAppearance={theme:AccountPreferences['theme'];sidebarMode:AccountPreferences['sidebarMode'];accent:string;mascotFilter:string};
/** Project only presentation settings from the exact verified account. No IDs,
 * study history or browser cache are transferred to the public application shell. */
export function readAccountAppearance(snapshot:LegacyStudySnapshot):AccountAppearance{
 const p=readAccountPreferences(snapshot.settings);
 return {theme:p.theme,sidebarMode:snapshot.settings.sidebarMode===undefined?'expanded':p.sidebarMode,accent:p.themeAccentColor,mascotFilter:readCloset(snapshot)?.color.filter??'none'};
}
function luminance(rgb:readonly number[]){
 const linear=rgb.map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});
 return .2126*linear[0]!+.7152*linear[1]!+.0722*linear[2]!;
}
const hex=(rgb:readonly number[])=>'#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
/** Custom colour remains recognizable, but ensure text/controls are legible
 * against the near-white themed surfaces. */
export function accountColourTokens(input:string){
 const color=/^#[0-9a-f]{6}$/i.test(input)?input:'#E93D82';
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const tint=hex(rgb.map(v=>Math.round(255+(v-255)*.08)));
 let accent=rgb;
 // Make all accent text usable against tinted backgrounds; on-accent white.
 for(let i=0;i<100&&(luminance(tint.slice(1).match(/../g)!.map(x=>parseInt(x,16)))+.05)/(luminance(accent)+.05)<4.5;i++)accent=accent.map(v=>Math.max(0,Math.floor(v*.94)));
 const accessible=hex(accent);
 return {'--account-theme-color':color,'--surface':tint,'--sl-surface':tint,'--accent':accessible,'--sl-accent':accessible,'--sl-focus':accessible,'--sl-on-accent':'#ffffff','--sl-chart-1':accessible};
}
