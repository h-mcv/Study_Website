# StudyLC UI — independent React contribution

This is actual React/TypeScript source, with CSS custom properties, for the parity-first StudyLC master specification (UI-A, UI-B, UI-D). It is isolated from the older app and from the unpublished local React work. The proposed design is not approved production styling.

## Integration
Review existing React components, tokens, routing, accessibility contracts, and package versions first. Reuse/extend existing equivalents; do not install a second UI system. Copy only `contributions/react-ui/` and the required `contributions/subject-models/` modules from this branch after reviewing diffs. `charts.tsx` currently imports the pure chart calculations from the sibling directory; adjust imports after reconciliation. No runtime package beyond React is required. Native controls are intentional starting points; adopt established libraries for complex menus, rich overlays and specialised charts where the project already uses them.

Example of a gated, developer-only preview:

```tsx
import { DesignPlayground } from './contributions/react-ui/DesignPlayground';
// Render in the existing authenticated/feature-gated developer route, not on production by default.
<DesignPlayground />
```

Actual routing, authentication and build configuration must be determined from the new branch. No route has been created by this contribution.

## Coverage
37 of the 50 family IDs have a first implementation and interactive demo branch: 01–37. All are **IMPLEMENTED_UNVERIFIED / partial**, not complete master requirements. The other 13 (38–50) have not been implemented here. See CATALOG in DesignPlayground.tsx for individual limitations. Each family remains tracked under its original numeric ID. Do not mark a family verified until all applicable variations and real browser checks pass.

- controls.tsx: button variants, fields, native grouped select, segments, tabs, single sliders, checkboxes, radio groups, switches, dates and date ranges, colour presets and scoped theme wrapper.
- layout.tsx: cards, stacks, wrapping rows, responsive grid, disclosures, accordions, galleries, navigation/breadcrumbs, local search, notices, loading/empty/error states, metrics and progress.
- overlays.tsx: native modal, drawer and sheet variants and explicit discard confirmation; inline information disclosure. Not full positioned menus, hover tooltips, or a full draft persistence solution.
- charts.tsx: responsive SVG line/area, signed/percentage stacked bars, selectable proportion charts, accessible numerical alternatives. Reuses existing contribution calculations; no fabricated student data. Advanced chart controls remain outstanding.
- advanced-charts.tsx: scatter and bubble plots, matrix heatmap, radar comparison, hierarchical treemap, adjacent-stage Sankey, searchable/sortable/paged/editable table, histogram, box plot, normal density. Reuses statistics, chart and probability modules. Missing data remains distinct from zero. Normal interval probability is calculated, but interval-specific shading is not yet implemented.
- planning.tsx: acyclic flowchart, collapsible tree concept map, sequence timeline, controlled network editing, calendar-day Gantt, month calendar and agenda, task board, weighted decision matrix. Display-only planning adapters do not own scheduling or persistence. Network editing uses keyboard-accessible move controls; pointer drag is still outstanding. Kanban drag payloads are scoped to a board instance, with a select-based move alternative.
- MoreDemo.tsx: interactive examples of all 15 newly added data and planning families using explicitly synthetic data and component-local state.
- tokens.css: scoped light/dark palette, typography, 4px spacing scale, radius, transition, status, focus and chart tokens, reduced motion and responsive styling.
- DesignPlayground.tsx: interactive catalogue, search and categories, light/dark theme, colour/font-size/spacing/radius/transition controls, local JSON import/export and CSS copying, desktop/tablet/mobile width previews. Edits are local to the preview, not persisted, and never applied globally.

## Verification and limitations
The 37 catalogue IDs are unique and sequential, each has a corresponding demo case, and relative imports resolve to declared component exports in the source files (113 structural assertions). This is a structural check only. No TypeScript compiler, React renderer, browser, accessibility audit, or full application build has been run on this contribution. Earlier chart model assertions are separate from UI verification.

Before integration run the existing project's TypeScript, lint and React test tools, then exercise light/dark and narrow containers (including mobile PWA), keyboard interaction, focus restoration, screen reader labels, invalid and missing data, repeated instances, long translations, and reduced motion. Check colour contrast with custom token overrides; unusual colour combinations are permitted in the isolated editor for experimentation and are not necessarily accessible. Verify gallery scrolling at the end of the list and RTL. Verify native drag-and-drop, board isolation, table edit callback validation, treemap area scaling, flow widths, chart label clipping, calendar leap dates, graph cycles and zero-weight ranking recovery. The illustrative decision scores are not empirical findings. Review native modal support, scroll locking, nested overlay behavior and dirty-state close paths. Do not use the demonstration dirty flag as a substitute for the real flashcard editor's draft persistence and recovery.

Complete all remaining variations, add the 13 missing families (38–50) and combined experiences, and obtain visual approval before wide adoption. The real roadmap, design tokens and authoritative component contracts must stay in the actual React repository. No production deploy, Supabase write, or change to existing application files was made.
