# React cutover ledger — verified preview checkpoint

Checkpoint: `63ab4ac` passed the complete [48186879554](https://github.com/h-mcv/Study_Website/actions/runs/48186879554) regression workflow. Later Community popularity and feature-request changes are pending verification at this record; two intermediate Community-copy revisions failed checks and the copy guard was corrected at `7744c39`. The existing Vercel production configuration still uses the original static app. This ledger is not permission to deploy or a statement of full parity.

## Existing workspaces

| Legacy route or feature | React implementation | Remaining cutover work |
| --- | --- | --- |
| Home, planner, tasks, timetable, study | Shared application shell, direct pages, local and staging planner, study recommendations | Exact legacy planner heuristics, integrated account navigation and all contextual actions |
| Flashcards | Typed library, editor, saved test player, recovery, offline draft handling, review history | Full structured/media editing and AI test parity, all recovery and community flows |
| Tests and exams | Native assessments, result and coursework editing, personal tests, multi-subject exam setup and editing, inline topics and reviewed photo import | Multi-paper same-subject coverage, official timetable, editing/removal of linked study blocks, live AI and hosted writes |
| Past papers | Native catalogue, filters, PDF and split marking scheme view, recents, editable answer data, blank pages, separate ink canvas, compatible JSON import/export | Exact pairing, direct PDF overlay/geometry, hosted answer storage, question finder and mock builder |
| Classes and course specifications | Topics, scoped deletion, editable wordbanks, native rich notebook editing, 41 original course spec links | Remaining rich note parity, curriculum cache analysis/import, mastery mapping |
| Insights | Legacy result projections and charts, read-only study history | Remaining legacy statistics, mastery and course coverage |
| CAO planner (LC) | Historical points, shortlist reads, staged create/edit/reorder | Full eligibility and deadline parity. Existing recurring dates were not asserted as authoritative; official CAO link provided instead. |
| Formula book (LC) | 86 original page assets, 111 entries, 27 sections, search/navigation/zoom | AI search fallback |
| Tools | 48 native tool routes in preview/src/tools.ts | Remaining legacy workflows, aliases and SEO verification |
| Maths Helper | Native LC/JC workspace, four-stop explanation slider, shared authenticated AI port, structured KaTeX answers, bounded recent context, step follow-up drafting, equation templates, local photo compression, explicit vision attachment and tool directory discovery | Hosted staging AI availability, automatic marking-scheme/formula-book reference ingestion, full MathLive editor and notebook crop bridge |
| Sparky chat and wardrobe | Native LC/JC `/sparky` chat and `/sparky-closet` rewards, verified staging AI port, optional bounded planner context, account-scoped in-memory history and one explicitly confirmed task-creation command | Complete browser verification, hosted staging AI/write checks, global assistant overlay, remaining action dispatcher, persistent history and global mascot colour integration |
| Games and openkrillion | 19 native games; local session scores | OpenKrillion and persistent score/leaderboard/multiplayer parity |
| Auth/settings/onboarding | Explicit staging account panel; direct workspace initial view | Production auth/session, callback and account lifecycle, preferences, onboarding |
| Community | Staging directory, preview, private import, explicit publication consent and owner-scoped unpublication | Automatic reconciliation, reporting backend, production permissions and live writes; copy-count regression pending |
| Feature requests | Native LC/JC route with approved ideas, moderated submission and vote toggle using existing RPCs | Complete regression and deployed staging verification, admin moderation parity |
| Mobile | Responsive React preview and isolated installable flashcard-only shell | Installed-device testing, offline cache and worker upgrade, account and draft parity |

## Remaining public routes

Compare [the existing route inventory](route-inventory.md) with `preview/src/tools.ts` and `preview/src/workspace-routes.ts`. The 48 native tool routes include the original calculator additions, translation, CAO points and grade explorer. Maths Helper now has a native `/maths-helper` preview workspace, with the original editor still linked. Sparky has native `/sparky` and `/sparky-closet` workspaces. Verify exam prep, feature-request hosted behavior, reference pages, aliases, manifests, service workers and auth callbacks against the legacy inventory; keep original routes available until their replacement checks pass.

## UI completion gate

226 old native control instances across 26 React feature screens now use shared primitives. The automated test rejects direct raw button/input/select/textarea markup in feature TSX. This does not certify every legacy control, every menu, every higher-level component variant, or visual parity. Check all remaining feature routes against the existing component catalogue, on desktop/mobile and in light/dark mode.

## Release gate

- Migrate remaining routes and hidden workflows with real data contracts, not wrappers around legacy HTML.
- Verify old/new behavior, staging account writes, owner isolation, offline and cross-device flows.
- Exercise the entire installed PWA and legacy draft migration, including rollback.
- Verify actual hosted routing, brand separation, SEO, callback allowlists and production data safety.
- Obtain visual acceptance and explicit production cutover approval. Keep the legacy build and migrations intact until then.

New staging topic/CAO mutations have model and regression coverage, not fresh hosted-write certification.

## Latest verification notes

The full regression workflow at `49fd177` passed, including Node tests, TypeScript, lint, both site preview builds and browser checks. The paper ink editor intentionally uses a separate annotation canvas; direct drawing on PDF pages is not implemented. An earlier run failed intermittently in the existing account-reconnection fixture; the subsequent full run passed. Test-only changes at `ddad2b9` return the observed account state atomically instead of separating the wait from the assertion. The subsequent full workflow at `e3381dd` passed. Hosted staging writes and installed mobile verification are still outstanding.

Maths Helper checkpoints `b71437b` (workflow [48121354495](https://github.com/h-mcv/Study_Website/actions/runs/48121354495)) and `a996ffb` (workflow [48121994754](https://github.com/h-mcv/Study_Website/actions/runs/48121994754)) passed complete regressions. The browser fixture verifies structured responses, solve-only output, follow-up context, invalid-response handling and sign-out isolation using a mocked provider, not a live staging provider. Photo support re-encodes locally into bounded JPEG input, strips metadata, keeps previous photos local, and preserves the existing edge-function request envelope. Photo and directory changes passed the full regression at `3f0d3d5` ([48123015001](https://github.com/h-mcv/Study_Website/actions/runs/48123015001)) after replacing an invalid embedded PNG fixture with a browser-generated image. No production deployment or database migration was made.

Sparky is deliberately limited to general chat, optional explicitly selected planner summary and reviewed creation of one homework/project task. No AI-provided arbitrary action name, record ID or patch is executed. Confirmed task creation uses the existing revision-checked planner repository; stale proposals cannot be applied, and opting out excludes previous context-grounded exchanges from later requests. Browser tests use an isolated mocked AI and account fixture, not a live staging provider or production write. The feature and its tests are committed; final browser regression status is pending at this record. No production changes were made.


## December 8 late checkpoint

- Source `47f2ecf` passed [48175122305](https://github.com/h-mcv/Study_Website/actions/runs/48175122305). The Games workspace now has 19 native games including Jelly Busters; OpenKrillion remains legacy. This does not certify score persistence or multiplayer parity.
- Vercel reported the three branch preview deployments ready at 22:19 UTC on December 8. This does not establish React route, authentication or live data-write parity. Production has not been cut over.
- Sparky adds one confirmed task-completion action, in addition to creation. The provider cannot select raw IDs: the title, subject and due date must match an unfinished homework/project in the explicitly shared planner summary, then resolve uniquely in the verified snapshot. The user must confirm against the captured revision. Already completed, ambiguous, stale and non-homework/project records cannot be changed by this action. Existing model tests and new mocked browser scenarios cover completion, discard and gating; full verification of this extension is pending. No new account or provider contracts, data migration, or production cutover.

- Sparky also supports a separately confirmed deadline change for an exact unfinished homework/project that was present in the shared summary. The dedicated planner command changes only the deadline, preserving all other task fields, identifiers, notes and unrelated records. Model and mocked browser tests cover exact identity, invalid dates, already completed and ambiguous records, and preservation of existing data. Verification pending.

## Scoped record deletion

- Source `a4a84d3` passed the complete [48177965431](https://github.com/h-mcv/Study_Website/actions/runs/48177965431) regression workflow, including deadline rescheduling.
- Added explicitly confirmed deletion of individual CAO choices, class topics and vocabulary/verb/synonym entries through the existing guarded staging writer. Original deletion handlers were inspected: topic deletion retains logged/past study and invalidates unlogged future plans; wordbank removal targets its category only; CAO removal retains remaining preference order. Duplicate IDs, unavailable subjects and unreadable relevant state reject the operation. Verb deletion also removes its saved forms. Preview confirmation is not the original timed undo toast; use account recovery for prior saved copies. Model verification pending, no production or live account changes.

- Learned tense preferences now use the original `wordbankLearnedTenses` structure, original Irish and default language catalogues, shared checkbox controls and the existing staging writer. Unknown saved IDs and all other language preferences and conjugations are preserved; malformed preferences are not overwritten. Read-only backups display saved preferences. Added model/browser checks. No AI conjugation generation or mastery inference added; verification pending.

- Topic detail disclosures now show original creation/last-study dates and recent personal difficulty check-ins. Easy/Normal/Challenging appends to the original `difficultyRatings` array without changing grades, mastery, topic confidence or future study plans, matching the legacy handler. Invalid history and ambiguous identities are rejected; read-only backups retain display. Model and browser tests added, verification pending.

## Coursework management

- Prior learned-tense and difficulty commits `793f12a` and `23312e6` passed complete regression runs 48179113281 and 48179289040.
- Added native coursework creation, editing, completion, milestone creation/completion and confirmed deletion via the guarded staging writer. Milestones create original-schema 45-minute project tasks; completion and removal update the exact linked task in the same mutation. Ambiguous, shared or missing links reject the change; subject changes are blocked while milestones exist. No automatic planner-to-milestone reverse synchronization, no timed undo, no official deadline claims. Backup display remains read-only. Tests added; verification pending.

- Native manual test creation and compatible editing now use the original single-sitting test schema, known/unknown topic selections, existing saved class times (09:30 fallback when no timetable), and the guarded writer. Edits preserve grades, topic evidence and unknown fields. Existing subject changes and post-result topic changes are blocked; inline topic creation and photo wizard remain legacy. Study-plan invalidation retains logged work. Tests added, verification pending.

- Restored covered-topic assessment outcomes and original confidence update rules in React. Requires a recorded grade, exact saved subject/topic identity and valid prior data; no AI inference or grade changes. Read-only backups display saved evidence. The original handler allowed entering topic outcomes before saving the overall grade; this preview intentionally requires a recorded result first. Added model/browser assertions. Verification pending.

## Exam setup

- Previous manual test and topic-outcome workflows 48181445317 and 48181641951 passed in full. Added native three-step examination creation with original kinds, multiple saved/custom subjects, optional covered topics, explicit time windows and linked non-skippable supervised study blocks. Saves the period and blocks atomically via the guarded writer. Rejects duplicate subjects, overlap with other assessments or linked study, and invalid dates. Ordinary recurring classes are preserved; their overlap is not resolved automatically. Existing exam editing, photo extraction and multiple papers for the same subject are not implemented by this setup. Planner now uses the original exam kind labels and hides orphaned exam-linked blocks. Model tests added; browser verification pending.

- Assessment deletion now requires explicit confirmation, removes only the selected exam and its uniquely identified original-style supervised blocks, and preserves logged study history and other records. Unfamiliar linked events require review. Unlike legacy's delete-only/temporary undo behaviour, the native path removes linked supervised blocks atomically, has no timed undo and retains topic confidence records. Model and browser tests added.

## Dated planner reminders

- Exam setup, browser tests and confirmed deletion passed workflows 48183956593, 48184038463 and 48184208669. Native dated planner reminders use the original records and manual add/dismiss actions. Completing homework/project via the shared planner command (including Sparky) creates one Bring in reminder for an actual upcoming class. Unlike the legacy fallback, no imaginary class occurrence is created when there is no visible class within 120 days. Existing reminders remain on reopen, matching legacy. Model coverage added; verification pending.

- Native planner deletion controls now cover whole timetable series, a single identified recurring slot, ordinary tasks and holiday ranges. Confirmations are required. Coursework-linked tasks must be removed through their own workspace, and exam-linked study through assessments. Logged study records and original reminders are retained. The deletion of a study slot also invalidates unlogged future plans. Model coverage added; verification pending.

## Exam schedule editing

- Native examination setup now reopens compatible existing exam periods (including custom subjects and original records without sitting IDs) and saves in place, preserving exam identity, result evidence, unknown metadata and existing supervised blocks. Existing subjects/graded topic sets and linked study blocks cannot be removed or reassigned in this editor; add new sittings/blocks or use confirmed whole-exam deletion. This intentionally avoids unverified historical study rewrites. Multi-paper same-subject and photo import are not yet covered. Model tests added, verification pending.

- Test and exam editors now create new class topics inline, as completed topics with the original date/rating fields. Draft labels are not persisted until the assessment save succeeds; duplicates and new topics for graded or unknown-coverage sittings are rejected. This differs from the original immediate topic save, to prevent abandoned drafts from modifying Classes. Model coverage added.

## Timetable photo extraction

- Native examination wizard offers photo extraction only through the verified account AI port. JPEG/PNG/WebP input is locally re-encoded with bounded size, no filename or metadata; explicit Extract action submits the prepared image. Schema-checked rows remain a draft, unmatched names use custom subjects, missing dates/times stay blank, and no inferred year or schedule is persisted until the normal review/save flow. Live staging provider and real-world OCR accuracy are unverified. Model tests added; browser coverage pending.

## Community publication service

- Added explicit review tokens tied to the verified account revision. Publication strips owner/card IDs, study history and unsupported media; validates a safe public snapshot, then uses the existing guarded study writer to set public visibility, followed by an owner/deck/revision-filtered remote insert or update. Unpublish marks the local deck private first, then deletes the exact owned remote row. No automatic public sharing, no schema migration, no live database writes in development. These are two separate existing persistence contracts: failures after the first write are explicitly partial/unconfirmed, not represented as a successful public write/removal. Missing or incomplete local decks cannot be modified by this flow. Model tests added; UI and mocked mutation verification follow.

## Feature request and Community follow-up

- Native `/feature-requests` on both brands uses the original three moderation/voting RPCs from migration `0024`, without exposing author/voter IDs or changing server-side permissions. Guest listing is available only through the explicitly connected staging service; writes require verified accounts. Tests use mock RPCs, not real requests or votes. No production changes.
- Community visibility updates now advance the existing deck revision stamp. Foreign-deck copy counts use the existing RPC only after a confirmed account save and are best-effort, with no automatic retries on uncertainty. Publication and unpublication remain two separately confirmed writes; partial results are surfaced to the user. Reporting cannot be certified against the checked-in database migrations. Automatic reconciliation remains outstanding.

## Sparky’s Closet

- Migrated all 10 original collectible expressions, 25 subject expressions, 6 colour themes and their original embedded artwork. Uses existing coin balance and unlocked IDs, revision-checked account writes, explicit purchase confirmation and insufficient-balance protection. Subject expression purchases resolve against the subject catalogue (the original handler only searched the general expression catalogue). No extra coins are created. Global assistant theme application and exact legacy earning parity still require review. Browser and model regressions added; hosted account writes not yet verified.

## OpenKrillion native practice checkpoint

- Added native seven-prompt practice using the original bundled independent bank and matching/scoring rules, three-second preview, 25-second answer window, correction confirmation and per-round/final results. Original daily game remains linked; daily persistence, review sheets, ocean effects, settings and score sharing are not migrated. Verification pending. No production changes.

## Isolated staging package

- `SITE_VARIANT=lc npm run build:staging` (or `jc`) creates a separate `dist-staging/<variant>` directory with actual React assets, direct static routes, a temporary alias configuration and noindex safeguards. CI builds both and attaches them separately from development previews. Production `npm run build`, root Vercel configuration, existing public domains and database remain unchanged. The package is for a separate static Vercel project only; no hosted route or staging sign-in result is implied. Production auth, SEO, missing legacy workflows and PWA cutover remain release gates. Verification pending.

## Empty account setup

- Native staging account can explicitly create an empty original-shaped study workspace only for a verified absent cloud row and absent local baseline. Uses the shared writer and insert-only expected revision, with no automatic retry after uncertain results. Confirmed receipt publishes the new owner-scoped state; existing account rows are never replaced. Model tests added; browser and hosted verification pending. Full onboarding and production login remain outstanding.

## Account recovery integration

- Empty workspace checkpoint `e4fb08f` passed [48254507651](https://github.com/h-mcv/Study_Website/actions/runs/48254507651). Connected current account export and previously tested selective history-deck recovery to the actual React account workspace. Recovery runs through the same revision-checked writer as planner and flashcard commands, publishes a confirmed new state, and retains existing private and public records. Only eligible independent term decks can be recovered; full structured/deleted deck reconciliation remains incomplete. No schema or live data changes. Verification pending.

## Native account draft recovery

- Account recovery checkpoint `b0020db` passed workflow 48255366804. Added actual account workspace draft scanning by subject, explicit owner/unowned review and manual text copy into independent private decks via the shared writer. Rechecks the original draft and account identity/revision at save time. New deck/card IDs prevent collision; original backups and unknown metadata remain untouched. Structured/photo draft inspection is still read-only, and origin isolation prevents a staging host from accessing live-origin backups. Added model verification; hosted and browser verification pending.

## Structured draft copy

- Fixed the failing browser locator by assigning explicit per-card accessible names. Native inspection can copy complete validated term/list/timeline/info and supported diagram cards as a private deck; external/unsupported images, HTML, music paths, review cards and source photos are not silently converted or copied. Original backups are retained. The source and account revision are rechecked through the same save path. Added model tests; complete regression pending.

## Account initial setup and route integration

- Recovery checkpoint `e3847e6` passed workflow 48274677726 and was fast-forwarded to main. Account route selects recovery instead of the planner; newly initialized empty study workspaces can add their first subject list atomically through the guarded writer and the existing subject schema. Existing subjects or completed onboarding are never replaced. This is a basic subject setup, not full legacy onboarding. No production auth or deployment cutover. Verification pending.

## Shared-copy private recovery

- Connected owned Community and older shared-set inspection to an explicit private-deck restore action. Re-fetches the exact owned copy, validates identical content and revision, rejects unsupported content, preserves existing records and uses the shared revision-checked writer. No remote publication, count increment or deletion. Independent restored copies intentionally have fresh identifiers; automatic in-place reconciliation remains outstanding. Added model verification; complete regression pending.

## Missing card reconciliation

- Owned Community recovery now offers an append-only action for unambiguous missing prompts in a stable-ID, complete private deck. Preserves existing IDs, cards, review history and study state; never changes public/published or tombstoned decks, never overwrites conflicting answers, skips duplicate prompts and uses fresh IDs without guessing section placement. Re-fetches and validates the owned backup before the guarded account write. Separate private copy remains available. Added model tests; complete regression pending.

## Staging auth lifecycle

- Implemented native sign-in, signup, confirmation resend, Google OAuth and password-reset requests with fixed same-origin PKCE return paths. Code exchanges are confined to the account/mobile return pages; recovery locks study reads and persists in the current browser tab. A verified JWT-bound SDK fetch prevents a password update under a switched identity. Password reset completes with local sign-out and a new sign-in. No production key, callback allowlist or live auth provider configuration was changed. Live staging email delivery, Google provider, callback allowlist and multi-tab recovery still require verification. Added model tests; complete regression pending.

## Legacy cache compatibility proof

- Added an owner-scoped, SHA-256-bound proof for a device cache that was verified clean and identical to its cloud revision. A later React save may use an unchanged retained cache as a backup while still using the current exact cloud CAS revision. Does not write or clear legacy keys. Different owners, dirty copies, changed bytes, uncertain or equal-revision conflicts remain blocked. The optional writer policy is covered by model tests and is not yet attached to a production client. No real student data was read or modified.

### Production account candidate (disabled by default)

The React account client can now be compiled with an explicit `STUDY_REACT_PRODUCTION_CANDIDATE=1` and `STUDY_REACT_PRODUCTION_PUBLIC_KEY` (publishable only). It refuses the hub, staging configuration, dev server and wrong canonical origin. It uses the legacy production auth storage key and owner-scoped clean cache proof, and surfaces browser backup recovery. Ordinary preview and production legacy builds are unchanged. This is not permission to deploy: no live authentication, old implicit callback compatibility, guest/dirty-cache reconciliation, or production rollback exercise has been verified. No production key has been configured by this change.

- Initial candidate regression detected a keyless-build bundle size/isolation regression: the dynamic account chunk was emitted even when no account was configured. Restored a compile-time guard and added staging-packaging refusal for production candidate configuration. Reverification required.

## Account paper answer storage

- Connected the native paper editor to the existing `exam_paper_answers` owner/file key, using reviewed revision tokens, insert-only creation, and exact-revision conditional updates. Invalid, foreign or damaged rows are not opened. A failed or competing save never triggers a retry or unconditional upsert. Manual account saves preserve unknown answer fields and leave legacy device caches untouched. Public browsing remains available. Cloud writes are not enabled in ordinary keyless previews; model tests added, hosted verification pending. Automatic detection and grading remain outstanding.

## React release candidate packaging and search metadata

- Separate `SITE_VARIANT=lc npm run build:release-candidate` (or `jc`) compiles native React, checks the exact brand route inventory and adds canonical URLs, titles, descriptions, homepage WebSite structured data, favicon and initial public HTML content. Re-emits the original brand-specific reference pages, keeps the independent daily OpenKrillion route until native parity, and prepares alias redirects and a candidate sitemap. Private workspace paths remain excluded from the sitemap. The candidate directory is not the live `dist`: it always uses noindex HTML/HTTP headers, a disallow-all robots file and `sitemap.candidate.xml` instead of `sitemap.xml`. It is not safe to publish as production yet. The public release switch, current-domain routing, PWA upgrade and feature parity remain outstanding. CI packages both variants without real keys. No production config was changed.

## Native question finder and practice list

- Added bounded, cancellable keyword search over the actual PDF text of up to eight selected papers (64 MB total, up to 100 pages per paper). Reports full/partial/failed scans and textless pages; no claims about unscanned papers or semantic question boundaries. Opens exact PDF pages and lets students collect, reorder and download a practice list with original source links and candidate marking schemes. `?section=questions` and `?section=mock` now open the native workspace. Does not fabricate marks or merge whole PDFs. The legacy shared AI topic-index tables lack checked-in migrations; AI semantic categorisation/cache, exact question extraction and printable combined mock PDF remain open. No schema or provider changes. Verification pending.

## Marking scheme pairing

- Exact archive-provided paths and unambiguous same-edition, same-part labels now offer one-click split-screen marking schemes. Paper One/Two, sections, parts, aural and other named components are distinguished. Conflicting labelled parts are excluded from the candidate menu; generic multi-part schemes remain explicit choices. Current archive manifest inspected: no explicit scheme links present, so the conservative labelled matching is used. No assertion that every SEC code or combined scheme is an exact match. Model verification pending.

## Explicit browser-cache preservation and guest import

- Production candidate now surfaces the existing explicit guest-import panel, plus a reviewed keep-both-copies flow for incompatible local caches. Same-owner or guest source must be reviewed and exported before approval; another owner's cache is never read, only its ownership marker is checked. Approval binds the source fingerprint to the verified account and revision and is invalidated on change. Original cache bytes are untouched; subsequent writes still use current cloud CAS. This is not automatic reconciliation or deletion. Unreadable/untagged-revision copies remain blocked; full dirty local merge and an absent cloud row with owned device work remain outstanding. Model verification pending. No production data was accessed.

## Native OpenKrillion daily route

- Migrated daily run, resume, pause, countdown, answer confirmation, results, full answer-sheet review and share text to React. Reuses the original framework-independent bank/rules/backend; old default API retained for rollback. Native daily storage uses original `ok:` keys only on matching canonical origins, isolated keys on previews; malformed stored runs fail closed. `/openkrillion/` is native in candidate builds instead of copied legacy HTML. The original animated ocean, sound, wardrobe and settings remain outstanding; no shared leaderboard exists in the original local backend. Production remains legacy. Verification pending.

## Installed mobile application transition

- Production candidate now preserves the existing `/mobile/` manifest ID, scope and start URL and emits the React offline shell at the original `/mobile/sw.js` worker URL. Preview installs remain separate, with separate cache prefixes. Worker updates wait until existing app windows close rather than force-reloading unsaved work. The root legacy worker has a pass-through retirement script at its existing URL; no legacy caches are deleted. Only same-origin allowlisted static shell assets are cached, never authenticated API responses or query-bearing callback URLs. This is candidate-only and not enabled on the live sites. Offline cold-start account verification, real installed-device upgrade/rollback and full mobile flashcard parity remain outstanding. Model verification pending.

## Reference pages in React

- Migrated all five LC and two JC generated reference pages to a shared React component using original schedule/topic data and source links. Existing exact nested URLs are real Vite inputs; the candidate build pre-renders the same React component for search metadata and no-JS readers, instead of copying the legacy HTML generator. Variant isolation remains explicit. Legacy reference generator is retained only for old build rollback. Tests pending.

## Official exam calendar workspace

- Migrated the original exam preparation calendar's year/subject/level filters, class-subject matching, historical and clearly provisional schedules, personal exam dates, removal, printable view and calendar export to React. Account edits use the original `examPrep.exams` and `examPrep.examFilters` shape through the shared revision writer; unknown records are preserved. A guest calendar is tab-local and exports to ICS. Uses the original Dublin timezone export helper and source inventory, not invented future dates. Personal calendar entries remain separate from grade-bearing assessment sittings (as in the original feature); multiple grade-bearing papers per subject remain a separate schema question. Tests pending.

## Exam preparation evidence workflows

- Native syllabus diagnostic tracker, exam readiness and mistake notebook (retry, reveal, mark reviewed/reopen). Original evidence weights, `examPrep` records, subject taxonomy and year separation retained. Account edits use the revision-checked writer. Backups are read-only. Remaining parity includes live specification analysis, automated evidence capture across tools and mistake-to-flashcard conversion. Verification pending.

- Mistake corrections can also be saved to the original private `Exam mistake review` deck. The command preserves existing card IDs and metadata, updates sync timestamps, refuses ambiguous or tombstoned decks, and does not publish to the community. Model tests cover repeated saves.

## Daily revision plan

- Ported the separate `examPrep.plans` revision-planning workflow using the original `makeStudyPlan` ranking, original topic mastery, stored exam dates, conservative verified due-question counts, coursework stages, and mistake records. Completed blocks survive rebuilding and previous unfinished work can explicitly carry forward. Old plan records and unrelated snapshot fields are retained. The plan opens the relevant React workspace; exact automatic deck opening and automatic midnight rollover remain outstanding. Model verification pending.

## Private flashcard management

- Restored legacy paste separators with a reviewed, bounded, atomic bulk import into private decks. React now supports explicit private card/deck deletion using monotonic legacy deck tombstones and folder membership cleanup, while retaining historical review evidence. Published, ambiguous and damaged decks are refused. Offline destructive commands are not exposed; AI/photo generation and remaining media/draft parity are still outstanding. Tests pending.

- Restored folder creation, rename, deck assignment and deletion using the original `flashcardFolders` shape. Folder removal never removes decks. Section and subsection removal retains all cards and removes only affected placement fields. Unknown or invalid folder structures fail closed. Model checks pending.

## React editor draft autosave

- Account-scoped browser drafts capture unfinished card/deck text, selected format, placement, graph additions, section names and pasted cards. Each editor has a unique ID; exact saved-record comparisons reject stale updates/removals from another tab. Close preserves the draft; successful confirmed save removes only the exact draft; explicit discard and JSON export available. Resume requires the original account revision, otherwise export for review. MP3 file bytes are not retained and a restored selection must be reattached. Legacy draft stores remain unchanged. Tests pending.

## AI-assisted flashcard creation

- Native reviewed question/answer generation from typed notes or one locally compressed study photo uses the existing authenticated AI JSON adapter. Only explicit Generate sends material; results are schema checked, editable, individually removable and exportable. Save appends a bounded batch through the original private-deck revision writer. No generated IDs, HTML, external links or structured payloads are interpreted. No live provider verification yet; legacy multi-photo and structured AI generation remain open. Suggestions are tab-local until saved/exported. Tests pending.

## Cross-deck saved Smart Test practice

- Added subject/all-subject saved mixed sessions, due-first and new-question selection, interleaved by source deck. Reuses valid existing single-card MCQ/list/timeline/text questions and their saved schedule; generates deterministic recall only when no usable question exists. Exact deck/card references and globally unique question IDs are checked. Up to 80 questions per resumable session, existing retry/scoring/history writer retained. Still finite batches, not yet full endless feed or AI-generated diagram/music grading. Verification pending.

## Course specification cache and progress

- Migrated the original 41-entry LC PDF catalogue, account-owned parser-v2 cache read, original card fingerprint, source-version validation, outcome/sub-objective rendering, and conservative mapping/evidence status into native React Insights. Unchecked cards are not labelled as missing knowledge. Cache loads use existing authenticated Edge Function; no service-role key or schema changes. The import/extraction and new AI mapping workflows still need migration. Verification pending.

- Restored explicit PDF import and analysis through the native authenticated AI adapter. The browser verifies the original Git blob fingerprint, extracts readable text in bounded batches, checks extracted official quotations against the cited source page, and generates the legacy stable outcome/sub-objective IDs. Students review the full result before saving to the account cache; incomplete analysis is not cached. Source coverage counts are shown. New AI card mapping remains outstanding. No live AI provider or cache write was exercised in this change. Tests pending.

- Restored explicit mapping of up to 40 unchecked flashcards per operation to bounded source-versioned objective candidates. Uses the original card signature and confidence threshold; invalid, stale or foreign objective references are refused by the revision writer. Recorded review history now retains existing question curriculumRefs, without attributing new recall questions to unverified objectives. Mapping sends only bounded textual card content after confirmation. The complete AI question generator still needs to consume this guidance; new mappings and new provider requests are not live-verified. Tests pending.

## Saved Smart Test AI marking

- Integrated AI short-answer marking into the native saved-test player. Explicit request uses the exact saved model answer/rubric and typed response, validates decimal score/feedback/missing points, and offers explicit confirmation through the original review scheduler and revision-checked writer. A stale cursor or duplicate result is rejected; self-marking remains available. No live provider calls. Also disallowed cancelling a curriculum save once it is in flight. Verification pending.
