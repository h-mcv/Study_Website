# StudyLC and StudyJC

Read [roadmap progress](docs/roadmap/progress.md) and the [requirements matrix](docs/roadmap/requirements-matrix.md) before roadmap changes. The [master specification](docs/roadmap/master-spec.md) defines phase order and acceptance criteria. Inspect Git status and preserve unrelated work. Record exact commands, results, known gaps and the next dependency-ready change in the tracker.

- StudyLC, StudyJC and their specialised flashcard PWAs share one repository. Preserve stable IDs, existing data shapes, account and origin boundaries, URL compatibility and PWA scope through migration. Use synthetic data for verification.
- Keep production deployment, merge, database migrations, destructive operations and public visual changes behind the approvals in the master specification. Verify preview and rollback paths before proposing a cutover.
- Run the Node tests and all three static build variants for build or route changes. See [development](docs/development.md) and [testing](docs/testing.md).
- Treat browser and AI inputs as untrusted. Keep state mutations owned and validated, and never initialise defaults over failed or incomplete loads.
- Keep preview builds isolated in `dist-preview/`. Phase 02 adapters currently read through injected auth and storage ports. The legacy app owns writes until its replacement has passed the data safety checks.
