# Native adaptive learning engine — V1

## Scope and relationship to the roadmap

This branch is based on React hosted staging source 3b8707fc3ae09131c4f53f6d8ca0b29cfbb09b00. It replaces the experimental JavaScript-only core and HTML injection approach from the earlier isolated adaptive-engine branch with native TypeScript domain services and a React view. It is not a production cutover or a full Phase 12 implementation.

- ARCH-14.49 and Phase 02/03: extract and type shared logic, preserve review behaviour, reuse the existing writer.
- ARCH-07.17: preserve native Smart Test, existing due dates and legacy record formats.
- EDU-G.21–23 / Phase 12: evidence weighting, question-level mastery, memory and application projections; curriculum mapping and validated readiness remain open.
- EDU-H.24–27: deterministic priorities and workload services; the existing bank now uses model ranking within comparable eligible review tiers. Planner scheduling and guided sessions are not yet integrated.
- EDU-E/F/I / Phase 11: mathematical marking and exam importance services are available, but authentic paper indexing, marking and diagnostic evidence require their own verified adapters.

## Inputs and outputs

`engine.ts` is a dependency-free native TypeScript mathematics module: academic marks, reliability, assistance, novelty, spacing, prototype forgetting, mastery and learning transitions, transfer accumulators, IRT-style difficulty, prerequisite readiness, misconception tracking, metacognition, fluency, historical importance, question quality, format allocation, interleaving, fading, candidate prioritisation, subject allocation and calibration. Constants are initial engineering hypotheses, not empirically fitted coefficients.

The existing native stored-study grading command records the optional `learningEvidence` object on the existing review-history entry: schema version, marking origin (matching/AI/self), first-attempt flag, review-session ID and canonical question-content version. No new raw answer, identity or separate storage is introduced. Existing guarded account saves, compare-and-swap checks and recovery paths remain responsible for persistence. The alternate checkpoint path and legacy entries without a known marking source remain unclassified.

`evidence-projection.ts` reads only the opened snapshot, checks question/source identities and content versions, rejects malformed or duplicated events, replays chronologically and produces per-question provisional estimates. Unknown old marking provenance is not invented. Self-marked and same-session retry scores are not used as independent evidence. At most one model update per identical question in 24 hours. Generated and user-supplied answer keys receive conservative unvalidated reliability even when scoring is deterministic. Recognition does not reset free-recall memory; application questions do not establish authentic exam transfer. A question fingerprint is a non-security version tag, not proof of answer correctness or an authentication mechanism.

This is question-objective-level replay, not a fully mapped course knowledge graph. Repeated variants cannot yet be reliably merged across questions. The existing bounded review-history window is the source of truth; old truncated history is not reconstructed. New metadata should round-trip in the existing JSON shape, but hosted/provider, device sync and legacy-save preservation require verification.

## Behaviour and user interface

The existing native bank still enforces readable sources, selected decks/mode, audio availability, exclusion lists and saved due-date eligibility. Existing due/weak priority tiers and subject/deck rotation remain. Within a deck and a single tier, if all eligible items have sufficient comparable native evidence (at least two modelled first responses and effective evidence at least 0.15), sort by the new candidate score. Otherwise keep original due-date ordering. New/unknown questions are not silently excluded.

The native React Insights Learning evidence tab shows observed review activity, limited evidence, due counts, and provisional review areas, not a numeric verified mastery or grade prediction. Both brands use the same services. The half-life model is a diagnostic prototype only: no FSRS integration or production rescheduling is claimed. No new AI calls are made for these calculations.

## Verification

Run the repository's existing npm test, npm run typecheck, npm run lint and preview regression jobs. Added tests/learning-engine-react.test.mjs covering math, canonical content tags, provenance, same-day/retry/self marking safeguards, malformed and stale evidence, native grading and actual ranking with fallback. The test-source checkpoint is f0e11359ef529a1e30c26141dbc846088133a066. Hosted data, browser interaction and CI must be confirmed before merge. No production writes or deployments authorised.

## Remaining dependency-ready work

1. Inspect CI and browser results; fix any issues. Verify metadata round trip, legacy compatibility, mobile and hosted guarded writes with synthetic accounts.
2. Build canonical, versioned knowledge-component registry and validated question-to-rubric mappings across decks, course outcomes and exam subparts. Add explicit assistance, confidence and timing provenance.
3. Connect independent question variants, misconceptions, validated per-component scoring, exam paper attempts, and diagnostic coverage. Keep old and unknown evidence distinct.
4. Choose a single production FSRS scheduler and validate it against existing schedules before replacing them. Do not run competing schedulers.
5. Connect full candidate generation, scaffolding, difficulty targets, interleaving, session budgeting, workload simulation, subject planning and explainable recommendations.
6. Validate curriculum alignment, marking agreement, delayed unseen exam outcomes, calibration and learning efficiency. Do not claim superiority or calibrated grades without evidence.

The new engine should implement the existing roadmap rather than duplicate its learning features or storage owners.
