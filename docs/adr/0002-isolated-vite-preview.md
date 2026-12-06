# ADR 0002 — Isolate the React preview from the legacy deployment

**Status** Accepted for the development branch.

The current Vercel projects serve the legacy `dist/` build. The React and strict TypeScript foundation uses Vite under `preview/` and emits `dist-preview/`. The legacy publisher's allowlist excludes the preview tree and the preview's output. Legacy production rewrites, service workers and account code retain their current entry points. The preview does not load a service worker, private data APIs or account credentials.

The web and dedicated mobile preview documents use one React shell and one stylesheet. LC and JC builds each emit two HTML pages. The hub emits its chooser only. The existing builder and the Vite config use the same public brand and origin registry. The selected variant is validated at build time. The preview theme selector is local UI state. The visual design is a parity foundation and does not change the live appearance.

Preview paths are intentionally an isolated multipage build with direct URLs. Routes owned by the legacy tool surface remain there until their migration is verified. Public pages migrated later need their existing direct URLs, metadata and useful HTML. An independent Vercel configuration is available for that preview without changing the existing production projects.

React 19.2.7 and the official React plugin for Vite 8 provide the UI and JSX pipeline. TypeScript 7.0.2 checks sources separately from Vite. Oxlint provides the preview's lint check and Playwright verifies actual built output. Versions and licence metadata are in the npm lockfile. [Vite documentation](https://vite.dev/guide/) and [React TypeScript documentation](https://react.dev/learn/typescript).
