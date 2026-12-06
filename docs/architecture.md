# Architecture

The baseline is a static, multi-variant site. A Node build script assembles the selected brand and Vercel serves the static output with configured rewrites. The full web app and flashcard PWA each use a large inline JavaScript closure with their own rendering, handlers and initialisation. The hub is a small standalone page. See the [feature inventory](migration/feature-inventory.md) for anchors and ownership.

- Desktop bootstrap combines inline styles, a landing/account shell, one or more feature layers, manually injected navigation metadata, global event handling, and route-specific updates through the History API.
- Mobile's markup, navigation and service-worker scope are distinct. Some underlying feature logic is copied across both HTML entry points.
- `study-prep/` contains existing module boundaries for deterministic business logic, reference documents, rehearsal and educational calculations. `supabase/functions/` owns server-side access and the AI, admin and device boundaries.
- The curriculum enhancement has build/source integration and a historical worker injection path. Preserve both behaviours until the ownership and retirement criteria are verified.
- Current page dependencies include Supabase JS v2 UMD, PDF.js 3.11.174, MathLive, MathJax, Spotify playback, PostHog, archive CDN and local modules. Some CDN dependencies are only major-version or unversioned. Recheck exact sources, licences and runtime requirements during extraction.

The [roadmap](roadmap/master-spec.md) governs React, strict TypeScript and Vite. Existing routes and rendering own the current UI until replacements pass parity. See [ADR 0001](adr/0001-static-asset-boundary.md) for the existing static publication boundary.
