# Motion

One system for the React app, in `preview/src/motion/`. It should not draw attention: things arrive from where you went, leave quickly, and keep their identity when they move.

## Rules

- Arriving takes longer than leaving (300 ms in, 140 ms out; bottom sheets 420 ms).
- Surfaces travel a few pixels and scale a few percent. Only entrances may overshoot.
- Something that moves between two places glides there. It does not fade out and back in.
- A refresh or data update is not an arrival and must not replay an entrance.
- Screen-filling views and embedded frames only fade.
- Off means immediate. The device's reduce-motion setting always wins.
- Settings offers None, Normal (the default) and Fancy. Normal stays quiet; anything celebratory or decorative is Fancy only.

## Where each behaviour lives

| What you see | Where |
| --- | --- |
| New screens cascade in, from the direction you moved (sidebar up/down, deeper/back) | `engine.ts` `reveal`, `readIntent` |
| Rows, cards and tiles glide, grow in and shrink away | `engine.ts` `settleList` |
| One highlight travels between sidebar items, tabs and chips | `engine.ts` `glide`; add new groups to `selectionGroups` and `motion.css` |
| Pop-ups and menus leave instead of vanishing | `engine.ts` `closeOverlay` |
| Collapsible sections open and close by height | `engine.ts` `toggleDetails` |
| Changing numbers, ticking a box, a rejected field, appearance changes | `engine.ts` |
| Press, hover, pop-up entrances, messages, progress | `motion.css` |
| The choice (device-only, `localStorage` key `study-motion-v1`) | `preference.ts`, `MotionSetting.tsx` |

## Fancy only

| What you see | Where |
| --- | --- |
| Tiles open into their page and fold back; task tick and strike-through; button ripples; tick sparks; flashcard tilt and swipe-away; Smart Test verdicts; answers writing in; unlocking a reward; theme sweep | `fancy.ts` |
| Score ring, Study Mode rings and breathing break, rolling digits, counting numbers, confetti on finishing, loading placeholders, coin balance | `react.tsx` |
| Confetti, sparks, ripples and coins themselves | `effects.ts` |
| Charts drawing, hover sheen, thinking shimmer | `fancy.css` |

A screen uses `useFancy()` (or a component from `react.tsx`) so that None and Normal render exactly what they did before.

Screens need no animation code. To keep the engine out of an area that animates itself, add `data-motion-skip` to it.

## Borrowed ideas

The timing scale and recipes follow [transitions.dev](https://github.com/Jakubantalik/transitions.dev), the sheet curve [Vaul](https://github.com/emilkowalski/vaul), list behaviour [AutoAnimate](https://github.com/formkit/auto-animate) and springs [Motion](https://github.com/motiondivision/motion). No dependency was added.
