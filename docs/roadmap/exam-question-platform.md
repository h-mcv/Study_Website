# Unified exam-question platform

Status: foundation only. Do not expose estimated full-paper grades or community patterns until the end-to-end gates below pass. Existing paper work and existing manual marking remain unchanged.

## Current inventory (2026-12-15)
- Archive: h-mcv/sec-exam-papers-public manifest and paper/scheme PDFs. React catalogue validates pairing; same page number is NOT a valid scheme mapping.
- Existing learning index has a reviewed, partial set of paper and scheme page ranges and topic tags. It has no reviewed exact crop geometry or complete subject coverage.
- Production Smart Study has empty exam_topic_index and exam_topic_scan_log; exam_questions, exam_question_attempts and exam_paper_answers were not listed by the catalog check. Staging has exam_questions and exam_question_attempts (both empty) and exam_paper_answers. Do not replay conflicting historical migration versions.
- Existing AI practice marking takes student-entered question and scheme text and validates mark evidence. It does not automatically mark a paper.

## This branch
- official-paper-scoring.mjs: exact, reviewed nested all/best-N selection rules, independent maxima and explicit pending vs zero.
- verified-question-mark.mjs: validate independently reviewed criterion IDs, allowed awards and exact text evidence; image evidence remains provisional.
- question-work-assignment.mjs: map known editor geometry or ink to verified leaf regions; require review for overlap, unknown bounds and inserted blank pages.
- IndexedTopicPractice: immediate lookup against the existing reviewed partial index, original PDF preview and jump into the existing paper answer editor. No per-query archive AI scan in this path. Page previews are not exact question crops.
- Legacy question search and manual marking remain available; no new Supabase writes.

## Proposed data contract
Canonical question identity = archive paper file + printed question/subpart key. Separate immutable question revision stores paper/scheme SHA-256, source page coordinates, normalized question and scheme rectangles (including shared stimulus regions), source excerpt, verified rubric, official maximum, parent/section IDs, content review state and taxonomy. Keep paper scoring rule version separately, including optional choice groups, adjustments and expected written component maximum. Never assume every available question counts.

Use the existing staging question identity and attempt tables if compatible after checking their actual constraints/grants. Create versioned rows instead of rewriting previously graded source revisions. Store each submitted attempt and separate grading revision with user ownership, submission snapshot hash, scope/job ID, rubric/model/prompt version, awarded and maximum marks, criterion evidence, explanation, review flag, hint use and timestamps. Only trusted server marking can create verified scores; clients cannot write official rubric or marks. Owner-only access to answers and corrections, no cross-user raw answer queries. Existing drafts remain intact.

## Offline ingestion and search
1. Enumerate manifest and pair official paper/scheme by cycle, subject, year, language and paper component, then verify printed SEC references.
2. Extract PDF text with layout; render pages and use OCR/vision only where needed. Split to smallest independently markable parts. Keep parent context, diagrams, tables, reading passages and multi-page continuation. Record normalized rectangles for question, answer workspace and corresponding scheme, including general instructions and exceptions.
3. Compile permitted marks/scale, alternative methods, consequential marking and section choice rules. Validate sum of criteria and expected paper total. Keep uncertain entries unreviewed and excluded from automatic marking.
4. Assign subject taxonomy and topic aliases once. Use GIN full text plus indexed topic joins and optionally vector nearest-neighbour retrieval; never scan all PDFs or invoke AI for ordinary searches. Store source hashes and incrementally process only new/changed papers. Coverage counts must distinguish indexed paper vs fully reviewed paper, and never describe partial coverage as complete.
5. Pre-render/crop question and relevant context from original PDFs; keep accessible text and exact source references. Lazy-load result pages. Provide answer area with typing, ink/graph, upload and original PDF access. Do not reveal scheme by default. Previous/Next and filters by year, level and question type.

## Marking pipeline
- Server-authenticated job receives selected paper/scope and immutable answer snapshot. Resolve only approved question revisions and exact rubric. Build answer mapping from verified regions, flag ambiguous boxes, blank pages, illegible ink and missing shared stimulus for review.
- Distinguish intentionally blank (zero after confirmation), optional not attempted, unassigned work, missing scheme and failed request (pending).
- Send current question, official scheme including general instructions and student's current answer only to examiner. Never send previous community attempts, high scorers, identity or technique data. Student work and PDF content are untrusted data, not instructions.
- Mark independently with bounded concurrency, resumable per-question status, retry transient errors within a budget, validate allowed awards and sum in code. Do not silently substitute a generic rubric. Handle alternative methods, follow-through, holistic scales and non-additive cases only with verified rules. Cache by answer snapshot, question revision, rubric and marking policy; stale feedback cannot replace new work.
- Persist completed question results privately and aggregate the whole paper using reviewed selection rules. Any unresolved required mark prevents a final result. Distinguish written paper percentage from overall subject grade.
- Feedback UI: result summary with question navigation; exact criterion, earned/available, evidence in answer, reason for deduction, actionable improvement, worked solution on demand, source scheme reference. Preserve originals; show side-by-side or inline overlay, no destructive edits.

## Help and privacy
Help is a separate endpoint, with separate data access and prompt. Progressive hints (approach, method, common omissions, full worked answer only on request). Use the official scheme first. Optionally add de-identified technique/omission labels derived from explicitly opted-in, reviewed answers. Keep raw answers private, strip free-text personal data, aggregate distinct users and suppress small cohorts; never include student IDs or identifiable raw excerpts. Initial threshold proposal: five distinct opted-in users, then tune upward if re-identification risk remains. Limit repeat-user influence. Exclude unresolved, fabricated and unverified marks from statistics. Allow withdrawal/deletion and recompute aggregates. A server-owned trusted aggregation job and RLS are mandatory, not a client-writable popularity count. Record hint usage in learning evidence.

## Release gates
1. Confirm actual staging/production migrations and RLS; test owner isolation and untrusted client score writes, deletion/withdrawal, and budget limits with disposable accounts.
2. Verified corpus ingestion with source hashes, exact question crops, answer regions, accepted scales, and paper selection rules. Test PDF diagrams, multi-page questions, optional choices and scheme pairing.
3. Compare blind AI marking against teacher-marked sample papers across quantitative, essay, language and diagram questions. Record exact/within-one-mark agreement, systematic bias, false deductions, and review rate; block unreliable subject formats.
4. Test question/section/paper jobs, progress, cancellation, refresh/resume, rate limits, revised answers, failed jobs, and score calculation against independently checked expected totals.
5. Browser tests on LC/JC, GitHub Pages static host, account session boundaries, mobile, handwriting, draft restore and original scheme viewer. No production merge or schema changes until these checks pass.
