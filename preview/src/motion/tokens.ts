/**
 * One motion scale for the whole site, mirrored in motion.css.
 *
 * The rules behind it (from the transitions.dev token scale, Vaul and Motion):
 * - Arriving takes longer than leaving, so dismissing never feels slow.
 * - Surfaces travel only a few pixels and scale by a few percent.
 * - Things that move between two places (highlights, list items) keep their
 *   identity: they glide instead of fading out here and in there.
 * - Only entrances may overshoot, and only slightly.
 */
export const duration={press:100,exit:140,fast:220,enter:300,sheet:420} as const;

export const ease={
 /** Default for anything arriving or changing place: quick start, long settle. */
 out:'cubic-bezier(.22,1,.36,1)',
 /** Leaving: gets out of the way. */
 in:'cubic-bezier(.4,0,.7,.2)',
 /** Bottom sheets, matching the iOS sheet curve used by Vaul. */
 sheet:'cubic-bezier(.32,.72,0,1)'
} as const;

/** Damped spring (ratio 0.8, about 1.5% overshoot) for travelling highlights. */
const spring='linear(0,.0205,.0729,.1461,.231,.3211,.4114,.4982,.5793,.6531,.7189,.7765,.8261,.868,.9028,.9313,.9542,.9722,.9861,.9965,1.004,1.0091,1.0124,1.0143,1.0151,1.0151,1.0145,1.0135,1)';
export function springEasing():string{
 return typeof CSS!=='undefined'&&CSS.supports('animation-timing-function','linear(0, 1)')?spring:ease.out;
}

/** Gap between siblings that arrive together, and the most that gap may add up to. */
export const stagger={step:35,max:210} as const;
