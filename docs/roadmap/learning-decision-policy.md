# Learning Engine decision policy — guided study

Status: implementation contract for the current integration branch, not a claim of calibrated educational effectiveness. All priorities and thresholds below are provisional engineering rules. Manual study modes remain independently selectable.

## Order of decisions

1. Eligibility: active subject, current reviewed source, confirmed covered sections where tracked, deadline and time fit. Unknown coverage is not automatically mastery. Protect due assignments and choose earliest deadline first among essential tasks.
2. Select activity: compare its existing urgency, coverage, evidence need, estimated time, recent practice and question-specific due status. Between comparable choices prefer another subject or substantive practice. The bounded repeat penalties are 12 for same activity kind, 6 for same subject and an additional 8 for flashcard activities following flashcard review. These are penalties, not prohibitions. A high-priority review can still win.
3. For guided Smart Test, select due/weak priority tier and source. For each single-source question compare the current locally selected intent and exact target; exact matches rank above compatible alternatives within the tier. Existing due questions are not removed or postponed because a different type would be ideal. New-content admission remains independent.
4. For new guided AI questions, use evidence-derived source-specific intent and choose the exact format and cognitive dimension locally. The provider writes a question only within that constraint. The decoder rejects a batch containing an incompatible type, dimension or source; it cannot silently substitute a different learning objective. Manual generation modes are unchanged.
5. Present independent attempt before correction. Log verified marks and assistance provenance; estimated marks are not teacher grades. A self-check or elapsed timer is not an independent scored observation.
6. Recalculate using the saved current snapshot on subsequent choices. Do not equate success on an identical question with unseen exam transfer.

## Guided question formats

Current decision code: question-intent.ts, adaptive-generation.ts, adaptive-bank.ts. Accepted observations come from evidence-projection.ts; group single-source observations and use at most five spaced independent observations per relevant response family. Distinct sessions and 24 hours separate retained observations. A strong signal requires two latest scores >= 85% and combined evidence weight >= .15; a weak signal requires two latest scores < 65% and weight >= .10. These do not establish mastery. When a type has repeated weak evidence, it can take priority within an appropriate intent; otherwise prefer a form with fewer observations, then the intent's pedagogical order. Difficulty guidance and target-success estimates are provisional, not validated predictions.

| Format | Learning purpose and selection condition |
|---|---|
| Definition / exact typed recall | Uncued factual retrieval; ordinary definition permits semantic marking; exact recall requires explicit approved alternatives and current source. |
| Short answer | Recall from information cards; explain or apply after strong recall; target repeated missing criteria. |
| Multiple choice | A limited recognition bridge after repeated weak unaided recall on a term source, or explicit manual MCQ mode. Recognition success prompts an uncued probe. |
| List | Retrieve documented items; also a short structured sequence when full timeline is inappropriate. |
| Timeline | Reconstruct a documented sequence (three or more distinct events for generated timeline). Strong cued performance prompts independent recall/explanation. |
| Diagram identification | Recognise a diagram where appropriate, particularly when labels are unavailable. |
| Diagram labelling | Check component knowledge when at least two usable source labels exist. |
| Diagram completion | Repair or apply diagram structure where actual removable components exist. |
| Diagram drawing | Reconstruct/interpret after positive diagram component or recall evidence. |
| Diagram description | Explain relationships or repair reasoning; not an independent drawing score. |
| Musical extract | Listen to the available authorised recording; answer short/definition questions about supported features. |
| Set work | Retrieve or apply documented musical analysis, never invent aural observations. |

## Other activities and chapter methods

| Activity | Trigger |
|---|---|
| Homework/coursework | Outstanding assignment; protect imminent deadlines. |
| Flashcard creation | Covered/partly covered section lacks confirmed deck. |
| Flashcard audit | Repeated omissions or stale coverage mapping, not every mistake. |
| Smart Test | Eligible due review or bounded new introduction. |
| Covered-section practice | Confirmed covered section; use rankChapterMethods, then select the highest-ranked method that fits. |
| Topic practice | Existing class topic for a subject without chapter tracking; only material actually covered. |
| Reviewed question | Scope, source and interval eligible; prioritise original marks, estimated-repeat weakness or a different question after successful repair. |
| Saved mistake | Explicit saved unresolved question, with additional manual scope confirmation for untracked material. |
| Exam preparation | Upcoming assessment, confirmed scope. |
| Manual task | Student's saved study plan. |

Section-specific recommendation rules: only reviewed single-section question bindings are eligible. Two independent low estimated scores on distinct recent days with a consistent error type can prioritise a matching skill; a reviewed school assessment recording forgotten content can also suggest retrieval. Ignore errors older than the last self-checked practice or outside the 30-day lookback; inconsistent evidence falls back to relevant subject methods. If no diagnosis is available, the subject-specific starting method or a different relevant method after prior self-check is used, explicitly labelled as a fallback.

| Chapter method | Purpose |
|---|---|
| Exercise | General application and checking of a covered method; also a timing/error-repair option. |
| Blurting | Retrieve definitions, formulas and missing facts. |
| Explanation | Reconstruct reasoning or analyse a concept. |
| Unfamiliar problem | Apply a method to a different supported problem, especially calculation weakness. |
| Diagram | Retrieve relationships and representations. |
| Practical investigation | Recall experimental method and rationale from studied practicals. |
| Essay | Construct a supported argument or analysis. |
| Source interpretation | Practise evidence-based reading, inference and interpretation. |
| Timeline | Reconstruct chronology and causal links. |
| Language writing | Retrieve and use vocabulary/grammar in written context. |
| Speaking | Produce language without reading a model. |
| Listening | Retrieve meaning from an authorised recording. |
| Music listening | Identify supported audible features. |
| Composition | Apply learned composition/theory conventions. |
| Performance | Practise an assigned passage. |
| Accounting | Apply entries, calculation and reconciliation conventions. |
| Economics | Apply and explain an economic mechanism/model. |
| Programming | Write or trace code against the exercise specification. |
| Design | Apply studied drawing/design constraints and conventions. |

## Explicit remaining gaps

The source-specific policy cannot yet establish that every AI-authored prompt actually tests its claimed cognitive dimension or is factually correct. It enforces metadata, source and format constraints, not semantic proof. The full topic/prerequisite graph, topic-level exam weighting, calibrated difficulty and success estimates, semantic mathematical equivalence and numerical tolerance marking, verified marking reliability, and richer evidence for oral, listening, practical and performance skills are not finished. New guided generation currently requires a single source, so cross-source synthesis needs its own reviewed eligibility and evidence policy. Chapter methods without section-specific evidence remain subject-aware recommendations, not personalised diagnoses. No production rollout or changes to student account data are authorised by this document.

## Reviewed section prerequisites and assessment scope

The optional section prerequisite graph is separate from specification-level prerequisite relationships: it uses the student's actual chapter and section identities, works on both brands, permits same-subject edges only, and rejects cycles and duplicates. Splitting a section removes its old edges. A prerequisite receives an additional `min(18, 8 + 4 × covered descendant count)` activity-priority points only if its two latest classified independent days within 30 days each contain exclusively estimated scores below 65%, from reviewed exact single-section questions. Multiple paths to the same descendant count once, and unseen or partly covered sections do not contribute. This is a conservative repair signal, not a mastery estimate. Unknown evidence does not block study or infer weakness. Existing urgent homework and due-question eligibility remain protected.

A student can optionally save covered scope for an exact class test or examination when preparing for it. Scope is bound to the assessment's current identity, subject, date and details; changed assessments, withdrawn coverage and retired section IDs invalidate the entire saved mapping. Eligible chapter practice, reviewed material questions and current confirmed deck reviews receive an additional `round(6 + 12 × (14 - days to assessment) / 14)` points only when every required section falls within the nearest reviewed assessment scope, between 0 and 14 days away. No double-counting of overlapping assessments, no guessed scope from subject names, no acceleration of individual review dates, and no implication of official syllabus importance. The assessment picker still allows explicit scope selection without saving it. The model currently uses provisional fixed weights; authentic exam-frequency calibration and a complete reviewed prerequisite graph remain future work.

## Reviewed numerical final-answer practice

A normal term card can optionally carry a student-reviewed numerical criterion (expected value, explicit nonnegative absolute tolerance, 0–8 same-scale unit aliases). This is mutually exclusive with exact text alternatives. The existing card editor and local draft storage retain these fields. Only the exact current source card, prompt, worked answer and criterion can authorise a native numerical question; AI-generated metadata cannot create an exact key. Bounded signed decimal, E-notation and simple fraction parsing uses rational BigInt arithmetic. Correctness requires an accepted unit when specified and `|answer − expected| ≤ absolute tolerance`, including the endpoints. No automatic unit conversion, significant-figure assessment, unrestricted algebraic evaluation, or method marks. Unsupported expressions receive no automatic grade. The student may explicitly self-grade instead.

The native question is a short, single-result exercise, introduced and refilled within the same guarded guided review budget and covered deck scope, after eligible scheduled work. Result-only scores use the ordinary scheduler and are deliberately excluded from FSRS, independent mastery/transfer projection and legacy exam-readiness evidence. The result and unit feedback are displayed only after the attempt or explicit reveal. A grade records a versioned result category (correct, wrong-value, wrong-unit) only with a consistent deterministic matching mark. Two latest same-category failures on distinct spaced first-response sessions within 30 days can prioritise a unit/scale explanation or calculation-method repair; current question/source identities and history provenance must match, and a later independent success or inconsistent category suppresses this signal. The selection policy does not infer a misconception or a specific incorrect step from the final number. AI fallback uses short understanding prompts based on reviewed source information, not newly invented exact numerical criteria. Existing due questions retain their schedules; the repair prompt is preferred within comparable priority tiers. General symbolic equivalence, relative tolerances, automatic unit-scale conversion and multi-step method assessment remain separate unfinished work.

## Reviewed symbolic expressions and rational equation solutions

An explicitly reviewed native term card may carry one algebra criterion instead of exact text or numerical tolerance. The criterion stores one Latin-letter variable, an expression and optional solution-set mode. The bounded polynomial parser uses rational BigInt coefficients, degree at most 12, bounded token/depth/coefficient sizes, and permits division only by nonzero expressions containing no variables. Exact coefficient equality tests equivalence without sampling or running arbitrary expressions. The default expression mode is appropriate only when equivalent forms are acceptable, not when a particular form is required.

Solution-set mode instead interprets the reviewed polynomial as equal to zero. A linear or quadratic equation is accepted only when the complete real root set can be proved rational using its degree and the exact discriminant (both numerator and denominator must be perfect squares). Repeated roots are deduplicated. The student submits all distinct roots as exact decimals or fractions separated by commas or semicolons; order and repetition do not affect set equality. Incomplete sets, extra non-solutions and mixed errors are distinguishable; unsupported syntax, variable denominators, irrational or complex roots and other unsupported equations are not automatically graded. Teachers/students must confirm the authored question actually matches the criterion. No automated working marks or claims of official marking-scheme compliance.

Native questions preserve the current source, exact criterion and approved intent. They are admitted only through the existing guarded budget and scope logic; existing eligible due work takes precedence. Ordinary scheduling only, with no result-only FSRS or conceptual mastery attribution. Two same-category version-matched independent first responses on distinct spaced occasions within 30 days can trigger an understanding question targeting completeness, checking candidates by substitution, or the transformation method. The system does not infer a specific misconception from the result alone. AI fallback receives a specific engine-selected understanding intent but cannot invent an exact answer criterion. Required expanded/factored forms, general equation solving, irrational expressions, multivariate equivalence, and method marking remain distinct unfinished capabilities.

## Required algebraic representations

The existing reviewed algebra criterion now also accepts explicitly authored expanded or fully linear-factorised modes. Equivalence is necessary but not sufficient. Expanded mode checks a sum of distinct collected monomials, permitting order changes, exact decimal or rational coefficients (including division of a monomial by a constant and grouped fractional coefficients), and no redundant zero terms. Factorised mode checks a nonzero leading scalar times linear factors, optionally raised to positive integer powers; the product must have the same polynomial and all its degree accounted for by linear factors. This intentionally does not check integer primitive factors, common-factor conventions, a particular ordering, or every mathematically valid notation. Authors must choose a supported model in the requested form and confirm that the instruction actually requires it. Non-equivalent responses and equivalent responses in a nonconforming form receive distinct result categories; unsupported expressions remain ungraded. The result-only mark is binary, not an official exam mark or a method score.

A native required-form question has its own intent. The current question, source and criterion versions are checked at marking. Two latest same-category, spaced matching first-attempt failures in 30 days can trigger an understanding question about the requested representation rather than merely repeating a calculation. The repair evidence is only valid on required-form criteria and does not imply a diagnosis or update conceptual mastery/FSRS. Generated questions may explain a reviewed form but cannot manufacture exact keys. Full general symbolic equivalence, non-linear irreducible factor conventions, multi-step marking and partial credit remain separate unfinished work.

## Reviewed multi-step mathematical checkpoints

An explicitly reviewed native term card can instead carry a rubric of 2–6 distinct labelled intermediate or final results, each worth 1–5 practice points. Each checkpoint uses the existing bounded numerical, polynomial, required-form or rational solution-set checker. The model answer, labels, criteria, weights and question must match the current source card. The student enters a separate response for each checkpoint before seeing the reviewed answer. An omitted or incorrect checkpoint earns zero; a matched checkpoint earns its stated weight. Unsupported nonempty responses block automatic grading, with an explicit self-check alternative. This is scaffolded result checking, not assessment of arbitrary handwritten working, method marks, carried-forward error credit or proof of the exact incorrect transformation. Use the reviewed labels and model only after an attempt; labels must not reveal the expected result.

The weighted practice score is preserved, but all required checkpoints must match for a successful scheduling transition, even if the weighted score exceeds the ordinary 85% threshold. Current-source deterministic first responses store a bounded outcome per checkpoint; two spaced first responses with the same first unmatched checkpoint within 30 days can select a short understanding prompt about that checkpoint if the reviewed explanation supports it. A correct later attempt, inconsistent first unmatched checkpoint, changed criterion, unverifiable score or assistance suppresses the signal. No FSRS or conceptual mastery credit is inferred from result-only scores. Guided native question admission, due tiers and existing workload limits remain in force. AI may write a supported explanation prompt, but cannot create checkpoint answer keys. Model-answer reveals in the native text player are saved against the current question before display, and a resumed revealed answer requires explicit self-grading rather than automatic matching or AI marking. This does not claim tamperproof or cross-version legacy assistance detection.

## Locally verified mathematical variants

A normal term card can instead explicitly opt into a reviewed exercise family. The author confirms that the card explains that method and that the deck covers the topic. The first implementation offers rational linear equations, expansion of two linear brackets, and constant acceleration from rest (velocity and displacement checkpoints), with four distinct bounded deterministic parameter sets per family. The ordinary card is retained. The mathematical constructor derives results, independently verifies rational roots by exact substitution, expanded coefficients by polynomial equivalence, or motion results by the average-velocity relationship and the checkpoint scorer. The generator is not an AI question writer and does not infer a curriculum mapping from a title. The stored descriptor contains a version, family and variant index; live marking reconstructs the prompt, worked answer and criteria and checks the exact source-card version. Modified, retired or forged descriptors fail closed. These are authored practice exercises, not SEC questions or calibrated difficulty levels.

The guided feed preserves eligible saved work and the existing daily and projected workload admission guard. It may introduce variant zero when the source is approved and eligible. Each later variant requires the latest two distinct first-response sessions on the preceding variant to be at least one day apart, within 30 days, both current-version matching marks with complete score 1. Assisted/self-graded results do not qualify. No duplicate variant indices, gaps or more than four per current source. Variant availability is projected separately from known due dates, allowing a study block to offer new practice even when earlier questions are scheduled later. The planner still checks subject, covered deck and remaining budget, and urgent homework is unchanged. Generated results use ordinary review scheduling (all checkpoints required), never automatic FSRS, mastery, exam-readiness or unseen-transfer credit. AI fallback may explain the reviewed method but cannot create or modify template descriptors or exact keys. The first implementation deliberately uses a finite versioned parameter bank; broad template authoring, procedural difficulty calibration, more mathematical topics, general free-form working and authentic exam-linked transfer remain open.
