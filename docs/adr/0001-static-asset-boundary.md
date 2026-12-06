# ADR 0001 — Publish an explicit set of legacy assets

**Status** Accepted for the development branch.

Vercel serves the legacy builder's output directly. The old builder copied unrelated top-level files and directories automatically, including developer docs, backend files and local workspace configuration if present. Adding the full specification and future tooling would further expand what the build serves.

The builder copies explicit public asset entries and writes generated HTML and discovery files. Hidden nodes and symlinks are excluded within public trees. The public exam archive tree remains optional so the existing local work can be built without editing or depending on it. New published files require an intentional entry or placement under an existing public asset tree. Keep existing standalone assets and browser modules available across variants.

The build contract test uses disposable fixtures and checks output contents, domain metadata, sitemap exclusions, root and mobile workers and the mobile manifest. It runs without a browser session, backend access or deployment credentials.
