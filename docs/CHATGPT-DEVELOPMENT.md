# Developing StudyLC 2.0 from GitHub

Branch from `codex/studylc-next` at its latest commit and target it with a draft PR. Start with [AGENTS.md](../AGENTS.md), pick a slice from the [independent backlog](roadmap/chatgpt-backlog.md), then read its requirements-matrix row and linked specification section. Use Node 24 and `npm ci`. This is a public repository. Commit only source, synthetic fixtures and settings safe for public distribution.

## Where changes belong

| Path | Responsibility |
| --- | --- |
| [`preview/`](../preview) | React 19, strict TypeScript and Vite multi-entry app. `src/main.tsx` mounts the shell in `src/App.tsx`. Keep feature components and domain logic together under `src/features/`. |
| [`preview/src/ui/`](../preview/src/ui) | Shared controls and scoped CSS tokens. Reuse these in migrated screens. `styles.css` owns the current shell theme. |
| [`preview/design-system/`](../preview/design-system) | Gated `/design-system/` entry. `react-ui/DesignPlayground.tsx`, `MoreDemo.tsx` and `EducationDemo.tsx` host the 50 family demos. `subject-models/` holds pure candidate models and checks. Promote a used model with its fixtures into its feature after comparing it with the existing engine. |
| [`preview/src/data/`](../preview/src/data) | Typed compatibility adapters, verified session, recovery reads and guarded account writer. Components receive feature interfaces or validated projections. |
| [`study-prep/`](../study-prep) | Existing educational calculations, plots, tool/practice catalogue, simulation code and evidence helpers. Reuse sound logic here during migration. |
| [`index.html`](../index.html), [`mobile/index.html`](../mobile/index.html), [`sw.js`](../sw.js), [`mobile/sw.js`](../mobile/sw.js) | Live desktop and mobile owners for production account writes, study/Smart Test, Sparky, course screens and tools still on legacy, and the installed PWA. `vercel.json` and `scripts/build-site.mjs` serve the live routes. |
| [`tests/`](../tests) | Node regressions, synthetic legacy fixtures, built-preview and legacy browser tests, and isolated database checks. |

## Add a feature or route

1. Add a typed feature under `preview/src/features/<feature>/`. Pass domain data and actions as props. Keep calculations testable without React, and reuse existing logic for migrated features. Add one complete interaction with empty and invalid-input states.
2. For a tool, follow [ProbabilityCalculator](../preview/src/features/tools/ProbabilityCalculator.tsx). Add its slug and label to [tools.ts](../preview/src/tools.ts), a matching `preview/tools/<slug>.html` entry with `data-page="<slug>"`, and the component in the `calculators` map in [App.tsx](../preview/src/App.tsx). Vite derives the tool inputs and the shell derives the tool navigation. Add the clean-URL rewrite in [vercel.preview.json](../vercel.preview.json) and test direct navigation.
3. For an existing workspace, add the view to the owning component's navigation, such as [PlannerWorkspace](../preview/src/features/planner/PlannerWorkspace.tsx), or follow the `src/main.tsx`/Vite entry pattern for a distinct top-level page. Keep existing external URLs and fallback paths in the [route inventory](migration/route-inventory.md). A preview route alone does not replace a legacy public route.

Use a shared button inside the feature's scoped surface. Use `sl-tool` in the current calculator shell to inherit its theme.

```tsx
import { Button, TextInput } from '../../ui/controls';
import '../../ui/tokens.css';

<form className="sl-ui sl-tool" onSubmit={calculate}>
  <TextInput label="Polynomial" name="expression" required maxLength={350} />
  <Button type="submit">Calculate</Button>
</form>
```

Run `SITE_VARIANT=lc npm run dev` or change `lc` to `jc`. [`config/site-variants.json`](../config/site-variants.json) defines the brand and origin, and [`site.ts`](../preview/src/site.ts) exposes the selected variant. Gate syllabus/tools by cycle where applicable and keep hub as a separate launcher. Share the same feature logic between normal web and `/mobile/`, using responsive layouts, labelled touch targets, keyboard access and a bounded scroll area. Keep mobile manifest identity, worker scope and offline cache policy with the legacy PWA until cutover approval. The React preview deliberately has no service worker.

## Data and integration contracts

| Domain | Use this seam |
| --- | --- |
| Session and saves | [`study-session.ts`](../preview/src/data/study-session.ts), [`verified-study-read.ts`](../preview/src/data/verified-study-read.ts) and [`account-study-writer.ts`](../preview/src/data/account-study-writer.ts). Follow [StagingAccount](../preview/src/features/account/StagingAccount.tsx) for lifecycle and current owner checks. Consume the exact loaded revision, handle conflict/unconfirmed receipts with refresh and review, and retain local drafts. |
| Flashcards and tests | [`backup-decks.ts`](../preview/src/features/flashcards/backup-decks.ts), [`flashcard-commands.ts`](../preview/src/features/flashcards/flashcard-commands.ts) and [`structured-card-editor.ts`](../preview/src/features/flashcards/structured-card-editor.ts) handle deck projections and edits. Reuse [`stored-study-commands.ts`](../preview/src/features/flashcards/stored-study-commands.ts), [`review-scheduling.ts`](../preview/src/features/flashcards/review-scheduling.ts) and [`review-outcome.ts`](../preview/src/features/flashcards/review-outcome.ts) for saved session progress and grading. Keep original IDs and formats. [`offline-deck-edits.ts`](../preview/src/features/flashcards/offline-deck-edits.ts) owns device reconciliation. |
| Planner | [`planner-repository.ts`](../preview/src/features/planner/planner-repository.ts) serves local, backup and verified-account data through one interface. Add edits as [`PlannerCommand`](../preview/src/features/planner/planner-commands.ts) variants. Use [`planner-calendar.ts`](../preview/src/features/planner/planner-calendar.ts) for recurrence and [`planner-availability.ts`](../preview/src/features/planner/planner-availability.ts) for free time. |
| Exam questions | Read the existing past-paper public routes and SEC links through [`study-prep/pages.js`](../study-prep/pages.js) and legacy past-paper navigation. Use synthetic, licensed or reviewed metadata for new interfaces. [`practice-set.ts`](../preview/design-system/subject-models/practice-set.ts) selects existing stable IDs, and [`exam-session.ts`](../preview/design-system/subject-models/exam-session.ts) handles timing and answer transitions. No React-wide question-bank or account exam writer has been approved. |
| Learning evidence | Read attempt/assessment helpers in [`study-prep/model.js`](../study-prep/model.js), flashcard scheduling/history through the saved-session commands, and exploratory mistake patterns in [`mistake-patterns.ts`](../preview/design-system/subject-models/mistake-patterns.ts). Carry source IDs, course/cycle, timestamp and provenance through typed read adapters. Keep sample and unconfirmed AI output out of account evidence. |

For planner UI, use the provided save callback and let `PlannerWorkspace` own revision and result handling.

```tsx
<Button onClick={() => void save({ kind: 'complete-task', id: task.id, done: true })}>
  Mark complete
</Button>
```

Keep one owner for auth, persistence, offline reconciliation, review scheduling, exam metadata, planner recurrence, calculation and theme. Use existing validation and stable IDs. Handle loss of identity, invalid reads and failed writes explicitly. Treat pasted, recovered and AI-generated data as untrusted. Use local browser storage only through the appropriate scoped repository. Keep new schema, live AI, account writes and public cutover behind their existing verification gates.

## Verify and submit

- Add a targeted `tests/*.test.mjs` regression for a new domain behaviour. For models and UI, keep model assertions and catalogue checks runnable with `sh contributions/react-ui/check-ui.sh`. Add built-UI interaction checks in `tests/browser/preview.mjs` or `tests/browser/design-system.mjs`.
- GitHub's [Regression checks workflow](../.github/workflows/regression-tests.yml) runs on branch pushes and PRs. Local equivalents are `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:preview`, `npm run test:drafts` and `npm run test:design` after installing Chromium. Build or route changes also require all three legacy static builds. See [testing](testing.md) for higher-risk database, auth and recovery checks.
- In the PR record the requirement IDs, exact checks, surfaces and exposed routes, data implications and any scope still open. Update the [tracker](roadmap/progress.md) and [matrix](roadmap/requirements-matrix.md) with evidence. Link CI for review and use the [preview guide](deployment.md#react-preview-configuration) for build artifacts and isolated deployment.
