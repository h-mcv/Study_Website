# StudyLC UI visual direction

The user explicitly requested that StudyLC's visualisations look as close as practical to the interactive diagrams, graphs, controls and cards shown in their ChatGPT conversations. This instruction supplements UI-A and UI-D in the master specification. The conversation diagrams are visual references, not screenshots of this React implementation. Use the existing application's brand and accessibility requirements; do not try to copy private ChatGPT internals, use a ChatGPT brand mark, or imply official affiliation.

## Required appearance

- Neutral white and warm charcoal surfaces; use the scoped light/dark palette in tokens.css as the starting point. Use a single restrained blue accent by default, with semantic colours reserved for meaningful statuses and data.
- Prefer fine one-pixel borders, medium rounding, flat surfaces, comfortable 4px-based spacing and minimal shadows. Do not default to gradients, glossy styling, excessive pill shapes, giant headings, or highly coloured cards.
- Use the established type scale, system/Inter fonts, compact readable captions and tabular numerical values. Numerical metrics should be visually prominent only when they help explain results.
- Visualisations should use crisp SVG or an appropriate existing chart/3D library wrapped with the same design tokens. Use thin subdued axes and gridlines, readable labels, intentional line weights, and subdued area fills. Meaningful scientific symbols and geometry must be accurate.
- Keep a primary plot or diagram adjacent to related controls, units and numerical outputs; on narrow containers, stack them without horizontal page overflow. Keep chart legends and accessible numerical alternatives near the visualisation. Use colour plus text or shape, never colour alone.
- Controls should update dependent content locally without AI round trips. Use consistent focus rings, clear selection state, native keyboard interactions where suitable, and 44px touch targets. Do not hide needed interactions behind hover.
- Display limitations and assumptions quietly next to the relevant educational model, not as huge decorative warnings. Missing information must remain distinct from zero. Illustrative practice data must be labelled as such.
- Maintain reduced-motion support; make animation optional and pausable. Use empty/error/loading states instead of rendering misleading partial diagrams.
- Keep the user-facing interface uncluttered; developer property editors, raw JSON and readiness metadata belong in StudyLC UI, not normal study views.

## Browser visual acceptance gate

Before global rollout, render the actual React playground in the current app, gated for development. Compare actual screenshots and interactions against the visual references in the conversation, not against imagined screenshots. At a minimum capture light and dark mode at approximately 390px, 768px and 1200px available widths. Include side-by-side multiple instances and embedded narrow cards. Check actual contrast, text truncation, tab order, focus, touch input, long labels, and visual fidelity. The illustrative previews in ChatGPT must not be presented as evidence that the site looks the same.

Inspect these representative families first: buttons, inputs, segmented controls, tabs, dropdowns, cards, progress metrics, line and bar charts, heatmap, radar, Sankey, flowchart, timeline, Kanban, graph, projectile simulation, circuit, economics, whiteboard, flashcard, quiz, and composed lesson. Then check every catalogue family and its variants. Use project-owned visual regression tools and add screenshot baselines only after the user approves the actual look. Record remaining differences in the real design-system tracker.

Allow the user to experiment with preview-only tokens and approve the design before applying tokens globally. Integrate with the current React theme owner and preserve existing UI preferences. Do not introduce a competing production theme or make public claims of full accessibility or visual verification until they have been tested.
