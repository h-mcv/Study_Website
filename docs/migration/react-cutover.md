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


## Printable practice sets and paper answer geometry

- The native practice builder now renders complete selected PDF pages into a separate printable window, in the student's selected order, with original source headings. It uses the existing bounded PDF.js renderer and browser Print / Save as PDF. Rejects duplicate, invalid and oversized selections; cancellation and errors close the incomplete output. Pages are raster images, not vector-preserving PDF merges or exact question crops. The previous text-list export remains available. Node tests, TypeScript and lint passed for the print checkpoint `fd9eb00`; full browser regression was still running when checked.
- The existing positioned PDF annotation editor already supports writing and drawing over rendered PDF pages. Added text-box width editing and individually confirmed answer-box removal, preserving unknown metadata and unrelated records. Question search page selection now flows into the matching answer draft page when present. New model tests cover selection, bounds and scoped mutation; complete regression and actual browser print behavior remain unverified. No production changes.


## Native exam preparation, public references and standalone game

- Replaced the exam-preparation redirect with a native React workspace for LC and JC: timetable selection, calendar download, official question examples and links into native revision tools. Existing historical and selected provisional timetable data are identified as such; no newly confirmed SEC timetable is claimed. Full regression passed at `e06e49f` (48345270886).
- Converted the seven existing timetable/topic reference pages to React while retaining their canonical URLs, crawlable initial HTML and links. Candidate and isolated staging builds now emit those pages and a native `/openkrillion/` shell instead of copying the legacy game HTML. The original source remains intact. Candidate builds retain noindex.
- Reused the original OpenKrillion engine and browser storage contract for daily/practice play, pause/resume, scoring, answer review, correction preferences, share text, history and streaks. Preserved all original guide sections, and distinguished the local game from the upstream service. Original ocean animation, sound, wardrobe, feedback and population features are not migrated. The storage regression now checks the exact game fixture keys and clears only those before the independent paper-storage assertions. Full regression, including packaging, passed at `fc8adc8` (48347601037). Added further direct-URL browser smoke tests at `9b8280d`; verification pending.
- The previous printable practice and positioned answer editing checkpoints `fd9eb00` and `b6b107d` passed full regression runs 48343562211 and 48344124753.

## Diagram and music recall practice

- Native card-type tests now accept a student's own drawing and written explanation before displaying the saved model diagram alongside their answer. Reused the native board editor, with image upload disabled for student answers. Music set-work questions accept analysis and self-grading; extract questions require an existing owner-scoped recording reader and audio path. These local rounds are self-assessed, not AI-graded, and do not yet replace the full legacy Smart Test engine or persist review schedules.
- Added a browser fixture for drawing recall and model comparison (`047c678`). Full regression for the latest changes is pending. No production deployment, real account data changes or schema changes.


## Mixed-deck saved recall

- Added all-subject and subject-ID-scoped rounds. Round-robin selection rotates subjects and decks, respecting ordered decks and shuffling others. Local practice uses deck/card composite identities and displays source labels; saved rounds retain actual original source references.
- The existing guarded study mutation now creates multi-deck sessions atomically, placing each generated recall question in its own deck bank. Existing matching questions and their schedules are reused only when globally unique and writable. Rejects duplicate refs, invalid cards, wrong subject, damaged banks and excessive sessions. Existing per-question grading and retry rounds continue to write to the original source question and review history.
- Bounded to 80 compatible cards per round. Does not implement endless AI generation, due-prioritized selection or all diagram/music formats in the persistent player. Local drawing/music recall remains separate. Unit tests cover interleaving, source-scoped review writes and rejection; browser tests cover subject-scoped local recall. Initial new test fixture lacked required settings; corrected at `1fc5c22`. Full verification of mixed-deck work is pending.
- The earlier drawing/music and direct public URL checkpoints passed full regressions (48347975446 and 48348452886). No production data or deployment changes.


## Continuous native Smart Test and curriculum checkpoint (9 December 2026)

- Mixed-deck saved recall passed the complete regression at `91d7a34` (48349777358). The native account Smart Test now selects due or unseen playable saved questions, rotates subjects and decks, keeps future-due questions out of the queue, and supports mixed, MCQ and short-answer modes. Explicit AI generation validates source aliases, answer shapes and objectives before saving to the original question bank through the guarded writer. Written grading persists scores, feedback, missing points, review history and original review schedules. Continuous AI mode refills the same saved session on Continue, generating a first batch if needed and atomically inserting subsequent batches with session advancement. Failed questions are scheduled for later review rather than immediately forced back into the continuous queue. Full regression passed at `4fcff2c` (48391092044) and `2879b35` (48391202279). The browser fixture uses simulated AI responses and isolated account data; no live provider call was made.
- Native saved diagram questions now support identifying, describing, labelling, completing and drawing supported model boards. Label targets come from exact source shapes, with deterministic marking; student drawings and explanations are checkpointed in the original session fields. Two-image vision marking validates the AI grade and writes the original scheduling evidence without changing model geometry. A self-marking alternative remains available. Full browser regression passed at `1337dbb` (48392373140). Source-based diagram generation validates graph shape references and derives hidden labels from the saved model, excluding unsupported geometry; the TypeScript narrowing fix and generation tests passed at `65e5bc0` (48392763343).
- Music questions can use saved set-work or extract analysis; the saved extract player resolves a single valid clip, and only the verified owner's recording reader receives its storage path. Generation and written-marking requests use saved analysis without private recording paths. Unavailable or ambiguous clips are not silently substituted. Full regressions passed at `2bb4894` (48393061390) and `9d6ba97` (48393161777). Real recordings and live provider output still need hosted testing.
- Classes now has a native, read-only course-specification tracker using the existing authenticated course-spec-cache function, matching exact owner, catalogue path, SHA and parser version. Displays previously cached statements and separate AI sub-objectives, source page links, coverage/practice/secure counts, practical outcomes, status filtering and pagination. Coverage checks original card signatures rather than guessing from subject or topic names; uncertain, changed or damaged mappings are not counted as checked. Existing explicit curriculum references are retained on newly saved review attempts. Added cache identity, cancellation, stale mapping and coverage tests. Intermediate TypeScript failure in the cache reader was corrected at `e5022b9`; complete verification pending. New PDF import/analysis, AI card matching and curriculum guidance for new questions still need native integration.
- All work remains on the React migration branch. No live student data, production database schema, keys, deployment settings or canonical production routing were changed. Full legacy feature parity, live account/AI/storage testing, production PWA migration and release approval remain gates.


## Curriculum imports and language workspace (9 December 2026)

- Native course-specification PDF import reuses the bounded renderer, verifies the catalogue Git blob SHA, retains page-linked official text only when it matches the extracted source, and stores separate AI sub-objectives. Each batch must validate before the existing owner-bound cache is saved; textless pages are reported, scanned PDFs require a different source. Import/analysis, guarded cache receipt, exact card mapping and matching across multiple batches passed regression workflows 48395825106 and 48396725146. The earlier Supabase invocation type error was fixed before passing.
- Smart Test now receives a bounded selection of matched objectives with exact source aliases and current cached course identity. Flashcards remain the question source; missing curriculum data does not block generation. Explicit objective references flow into review evidence. Native Classes and Insights share the course-spec tracker, and the synthetic PDF/account Chromium workflow passed at `6c4211e` (48396686172). This does not establish accuracy on every real specification, live cache availability or actual provider performance.
- Ported the original local Spanish, French, German and Irish conjugation engine to TypeScript. Missing learned tenses are generated with local rules or the existing authenticated AI fallback and reviewed/edited before append-only save. Existing conjugations remain unchanged. Translation lookup preserves the supplied side; meaning search is bounded to a disclosed candidate shortlist and returns only existing aliases; alternative suggestions remain drafts. Tests and complete regression passed at `87bd27f` (48397948978) and `50cba20` (48398217506). An intermediate control-character lint warning was fixed.
- Native vocabulary photo extraction uses local image compression, explicit submission, editable pair selection and atomic guarded import with duplicate skipping. The first combined browser test failed because a searchbox label also matched its clear button; corrected the locator at `6056fca`, which passed complete regression workflow 48399111596. All AI and account tests use synthetic responses and data.
- Added language-class essay marking from typed text or a locally prepared photo, exact source-snippet validation, spelling/grammar/expression feedback, explicit transcript confirmation for photos, discard/save, original-shaped essay history and selected-topic rating updates. New writes preserve unrelated topics and entries and use the revision-checked account writer. Feedback is formative, not an official grade. Legacy history records that fail validation remain unchanged but are not rendered. Model tests and a combined Chromium scenario are committed at `4690932`; full regression pending when recorded.
- No production deployment, live account writes, database migrations or provider changes. Planner, notebook, PWA, remaining hidden legacy workflows, live hosted authentication and storage/provider verification, SEO routing and final deployment safety remain cutover gates.


## Stage 1 user-facing parity recovery (11 December 2026)

The user clarified that Stage 1 must preserve the original StudyLC/StudyJC experience while replacing the single HTML implementation with React and TypeScript. The parity-first branch restores the original navigation and page structure, not a new redesign. Existing verified writers and recovery paths remain mandatory.

- The parity shell now includes the legacy-style dashboard, timetable, study plan, tasks, classes, flashcards, assessments, games, CAO, Insights, tools, paper browser, chat, closet and appearance selection. The complete regression passed for the Games fixture correction and CAO/Insights checkpoint (48810168705 and 48810527719). These checkpoints do not imply every hidden interaction has parity.
- Past Papers restores LC/JC level selection, subjects, year rows, recents and matched marking schemes. In parity mode the positioned editor renders continuous pages, mounts nearby canvases, supports direct answer placement, drag handles, checkbox/text editing, ink and scoped erasing, and inserts blank pages. The editable paper and scheme now share the split viewer. Model tests cover geometry, preserving unknown imported data, and erasing only a recognized stroke on the chosen page.
- Verified existing account answers are read automatically; clean empty drafts are initialized only after PDF page-count verification and a confirmed absent account row (or guest mode). Autosave is debounced, requires an owner/file/revision baseline, pauses on conflict or uncertain receipt, and does not automatically upload imported/recovered drafts. Manual saves and export remain available. Synthetic browser PDF fixture exercises the continuous view; actual remote PDF decoding and autosave on a disposable hosted account still need validation.
- Chat now restores room settings, member lists, invites and leaderboard tabs. Room stats are read only after verifying membership of the selected room; request only bounded memory points, streaks and review counts under the existing RLS policy. No schema change. Unit tests reject foreign stats and absent membership.
- A parity browser failure confirmed four duplicate chat sections. Inspection found a duplicate mounting path in App when the SPA enters Past Papers. The account workspace is now mounted once at a stable shell location, with explicit single-mount and compose-action assertions. Do not waive these checks or select the first duplicate. Latest combined browser verification is pending.
- Earlier React browser regression detected the changed paper import input label; restored its accessible name. The latest complete verification is pending at this checkpoint. The latest branch head before this note is 5302715640931ae48c6af2a8597edff11d6f52e8.
- Remaining: verify current CI (especially account singleton, continuous PDF and chat tab scenarios); test paper save conflicts, actual renderer/remote documents and hosted accounts; complete legacy mentions/unread indicators and any missing guest/local-paper persistence; compare individual tool and settings workflows; confirm production cutover and service-worker routing. The original production branch, live student data and schema were not changed.


### Subsequent parity checkpoint (11 December 2026)

- The duplicate-chat regression was diagnosed with DOM ancestry checks: exactly one account workspace, exactly one initial chat workspace, four chat sections after cancelling a compose dialog. The underlying account fragment reused the same owner UUID as the React key for different sibling panels. Prefixing keys by feature and owner resolves the duplicated DOM without weakening assertions. Browser parity job 150146924712 (48831527406) passed, including room leaderboard, settings, compose cancellation and the single-account checks. The accompanying lint failure (two unnecessary regex escapes in mention validation) was corrected at e9b1590.
- Restored legacy mention token compatibility, member autocomplete, cursor restoration and display highlighting without HTML injection or requesting email addresses. In-app unread badges now work even when desktop notifications are disabled, and only validated per-account read cursors are retained in browser storage. Parity builds use persistent unread state; standalone/non-persistent notification consumers retain the initial baseline behavior. New model and synthetic browser tests exercise marks-as-read and mention completion; parity shell passed at 48833092675. A planner/foundation browser failure in an earlier run revealed the first-poll behavior regression; fixed at 9b2daee and 00891aa. Final full suite still pending.
- Settings now includes legacy-style year and school choice tiles; profile, school and appearance drafts notify the existing navigation and sign-out guard. Explicit saves continue to use revision-checked writers. The browser test changes the year, verifies navigation is blocked, cancels and confirms the dashboard is accessible, without writing student data.
- Guest paper storage is separate from signed-in account and original legacy caches. Exact paper/namespace baseline, validation, compare-before-save and optional browser lock protect against overwriting a newer tab's copy; no server or analytics call is made for guest answers. The guest paper editor automatically opens this isolated saved copy and uses the same debounced autosave. Tests preserve old storage and reject stale/foreign/corrupt copies. Model tests passed at 48833092675. The expanded browser test creates a positioned answer on a synthetic PDF, saves it locally, reloads and checks the text. Latest run 48833192901 is pending when this note was written.
- Remaining release gates: latest full regression, actual hosted PDF and signed-in save/conflict verification, individual legacy tool workflow and styling comparison, remaining settings interactions, production PWA/cutover checks. No production deployment or live student data/schema modifications were made.


### Tool and release packaging checkpoint (12 December 2026)

- The previous parity checkpoint e848b86 passed all seven CI jobs (48833448929), including the continuous paper, guest save/reload, chat, mobile and settings regressions.
- Restored legacy live calculator interactions and presentation: blank initial fields, exact/decimal answer format, quadratic/simultaneous/motion/trigonometry/chemistry/significant figures, statistics, readability, unit conversion and the coloured searchable periodic table. The original CAO maths-grade wizard and best-six tiles use the existing typed score models, and the scientific calculator has the original casing, two keypad layouts, angle and shift controls, history and help. The tool directory and return navigation follow the original structure. Calculator browser coverage passed in 49001866253.
- Production packaging now explicitly selects the legacy-parity presentation on LC/JC and the hub presentation on the hub; the startup report and package manifest expose that choice. Tests verify all three synthetic packages and reject first-party legacy JavaScript in the compiled application graph. The full seven-job package checkpoint 49002034865 passed. This is build evidence, not a production deployment or certification of every legacy behavior.
- Translation restores the two-pane layout but retains explicit submission before text is sent to a third party. Formula Book restores the contents toggle and active entry. Grade Explorer restores the comparative chart, grade/bracket and My Subjects filters; cumulative brackets use actual sums, archived estimates remain labelled, and unavailable years/levels are not fabricated. Verified account subject names alone are passed to this filter. All seven jobs passed at 49002374119.
- The original four study-planning choices in Settings use the existing revision-checked planning command; pending changes participate in navigation/sign-out guards. The tool directory restores all 34 original catalogue entries in original group order with descriptions. Latest parity browser coverage, including translation same-language submission without network traffic, grade filtering, formula contents, planning edit cancellation and directory, passed in 49002875719; six of seven jobs had completed successfully when recorded, with the full React/design-system job still running.
- Remaining release gates: verified disposable hosted account/provider/PDF and save-conflict testing, real installed-device/PWA upgrade and visual acceptance, remaining settings and hidden legacy behaviors (including sample/reset/privacy access) and final approved production routing/cutover. No live student data, schema or production branch was changed.


### Settings, guest workspace and prebuilt release checkpoint (12 December 2026)

- The settings maintenance panel adds a sample week with LC/JC subjects, classes, tasks, activities and topics, using validated revision-checked updates. It preserves existing subjects and topics, rejects conflicting schedules and does not fabricate exam results, rewards or personal details. Reset is intentionally scoped to the planner: the user reviews counts, exports a backup and types an explicit confirmation; linked or managed study data blocks the reset. This is not the unrestricted legacy full-account reset.
- Privacy is accessible from Settings. The notice distinguishes local guest use, external services and account data; a verified operator contact address still needs configuration.
- Guest Settings now opens without authentication and uses the existing local planner repository, including revision checks, appearance persistence, maintenance controls and pending-navigation protection. It neither adopts original legacy storage keys nor synchronizes with an account. It does not yet cover all legacy guest settings. Browser coverage verifies appearance persistence, creation of a sample timetable, reset review and backup download, and retention of an existing guest PDF answer. All seven jobs passed at 49003950855 and 49004464612.
- Added the package-only `npm run build:react-vercel-output` command, which stages a separate Build Output API v3 artifact at `dist-react-prebuilt/<variant>/.vercel/output`. It validates the compiled package and explicit native page routes, preserves known legacy aliases, uses private noindex and worker cache headers, and excludes internal reports from static hosting. Synthetic artifacts are noindex and never intended for production. The branch's preview configuration and the main production configuration remain unchanged. The latest full regression (49004896497) had five successful jobs and two in progress when checked; the Node/legacy build and new route model tests passed, while the React prebuilt package verification and parity browser run were still pending.
- Read-only inspection of the configured Supabase staging project's schema and deployment metadata confirmed the expected study, paper, chat, community, game and integration tables with RLS enabled, and deployed admin-api, course-spec-cache, music-analysis and ai-chat functions. The Garmin watch-pair, watch-exchange and watch-schedule functions exist in source but are not deployed on staging. This is metadata inspection, not proof of actual authenticated provider calls, RLS behavior or device pairing. No student records were read or modified, and no function or schema deployments were made.
- Release gates still include completing prebuilt verification, disposable hosted-account and provider tests, the staging Garmin deployment/test decision, real installed-device upgrade testing, visual acceptance and approved production cutover. Production credentials remain restricted to official production origins; preview smoke tests cannot be substituted for an actual controlled production validation.


### Prebuilt routing and regression repair (12 December 2026)

- The parity branch now redirects both `/practice/<tool>` and `/tools/<direct-calculator>` aliases to their exact canonical React pages, excluding unavailable JC routes. Node and five browser worker jobs passed at `e159fd6` (49005590924); full release verification failed in the pre-existing packaging test script.
- Runs 49004896497, 49005234510 and 49005590924 failed at the packaging verification step because a malformed assertion contained duplicated source code, not because the compiled application failed to build. Repaired the script at `73f6848`, retaining checks for every route, canonical URL, index policy, internal file exclusion, mobile manifest and worker safety. Added fail-fast syntax checks for scripts and browser test modules at `fea1214`.
- Synthetic prebuilt output now has noindex HTML meta tags as well as noindex response headers and a disallow-all robots file, even if a static server ignores Vercel routing (1231a9a, 36dda44). Approved production metadata is unchanged. Latest full verification is pending (49006241051).
- No production configuration, data, deployments or domain assignments were changed. Hosted account and provider verification, real-device PWA and Garmin testing, remaining behavioral parity and approved release remain open.
