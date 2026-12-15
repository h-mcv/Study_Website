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
type RGB = readonly [number, number, number];

function luminance(rgb: RGB) {
 const linear = (value: number) => {
  const ratio = value / 255;
  return ratio <= .04045 ? ratio / 12.92 : ((ratio + .055) / 1.055) ** 2.4;
 };
 return .2126 * linear(rgb[0]) + .7152 * linear(rgb[1]) + .0722 * linear(rgb[2]);
}

function hueOf([red, green, blue]: RGB) {
 const max = Math.max(red, green, blue);
 const range = max - Math.min(red, green, blue);
 if (range === 0) return 0;
 const hue = max === red ? (green - blue) / range
  : max === green ? (blue - red) / range + 2
  : (red - green) / range + 4;
 return (hue + 6) % 6;
}

function hueTint(hue: number, saturation: number, lightness: number): RGB {
 const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
 const secondary = chroma * (1 - Math.abs(hue % 2 - 1));
 const channels: readonly RGB[] = [
  [chroma, secondary, 0], [secondary, chroma, 0], [0, chroma, secondary],
  [0, secondary, chroma], [secondary, 0, chroma], [chroma, 0, secondary]
 ];
 const [red, green, blue] = channels[Math.floor(hue)] ?? [0, 0, 0];
 const offset = lightness - chroma / 2;
 return [red, green, blue].map(channel => Math.round((channel + offset) * 255)) as unknown as RGB;
}

const hex = (rgb: RGB) => '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');

/** The original Colour mode derives the shell palette from the chosen hue.
 * Keep the selected colour intact for the picker and ensure accent text is legible. */
export function accountColourTokens(input: string) {
 const color = /^#[0-9a-f]{6}$/i.test(input) ? input : '#E93D82';
 const rgb: RGB = [
  parseInt(color.slice(1, 3), 16),
  parseInt(color.slice(3, 5), 16),
  parseInt(color.slice(5, 7), 16)
 ];
 const hue = hueOf(rgb);
 const background = hueTint(hue, .58, .82);
 const surface = hueTint(hue, .4, .97);
 const secondary = hueTint(hue, .48, .91);
 const selected = hueTint(hue, .6, .88);
 const faintestSurface = Math.min(luminance(surface), luminance(secondary), luminance(selected));
 let accent = rgb;
 const darken = (value: number) => Math.floor(value * .94);
 while ((faintestSurface + .05) / (luminance(accent) + .05) < 4.5) {
  accent = [darken(accent[0]), darken(accent[1]), darken(accent[2])];
 }
 const accessible = hex(accent);
 return {
  '--account-theme-color': color,
  '--legacy-theme-bg': hex(background),
  '--legacy-theme-muted': hex(hueTint(hue, .2, .4)),
  '--legacy-theme-text': hex(hueTint(hue, .35, .15)),
  '--legacy-theme-line': hex(hueTint(hue, .4, .74)),
  '--legacy-theme-selected': hex(selected),
  '--legacy-theme-secondary': hex(secondary),
  '--surface': hex(surface),
  '--sl-surface': hex(secondary),
  '--accent': accessible,
  '--sl-accent': accessible,
  '--sl-focus': accessible,
  '--sl-on-accent': '#ffffff',
  '--sl-chart-1': accessible
 };
}
