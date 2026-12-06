# Adaptive learning engine v1

This branch implements the deterministic mathematical core of the StudyLC/StudyJC learning-engine design, plus a conservative adapter for the existing adaptive Smart Test. It is not a full adaptive-learning product rollout.

## Run
- `npm test`: mathematical and legacy injection regression tests.
- `SITE_VARIANT=lc npm run build` or `SITE_VARIANT=jc npm run build`: legacy site build with the engine in shadow mode.
- `STUDY_LEARNING_ENGINE=off`: original build behaviour.
- `STUDY_LEARNING_ENGINE=priority`: preview ranking among already-due questions, when all candidates have shadow models. No change to legacy due dates.

## Data flow
The existing `adaptiveRecordOutcome` function records an answer in reviewHistory. The adapter receives the event ID, review-session ID, timestamp, first-attempt status, score, format and dimension. It adds a versioned `learningEngineV1` object to the existing question record. This contains provisional mastery, weighted observation count, uncertainty, prototype memory half-life, review prediction, separate transfer accumulators and limited event-deduplication history. Existing original scheduling fields are unchanged. No raw answers or identity data are duplicated.

## Implemented mathematical services
- rubric marks and evidence weights;
- prototype half-life recall and intervals (not FSRS), learning and relearning;
- Bayesian skill estimates, uncertainty, transfer accumulators and explicit propagation weights;
- IRT-style success probability, difficulty inversion and calibration;
- prerequisite readiness, misconception tracking, confidence calibration and fluency;
- exam importance, question validation, similarity, format mix, interleaving and fading;
- exam-horizon weights, candidate priority, time budgeting and subject allocation;
- weighted readiness, cross-entropy, personal parameter weighting;
- pure event reducer with conservative treatment of skips, reveals, duplicate IDs and stale events.

All constants are version-1 engineering defaults, not proven optimal values. The default shadow mode does not change question choice or existing scheduling. Generated answer keys are unvalidated; even deterministic selection against an AI-written key receives provisional evidence. Generated application questions are not evidence of authentic unseen exam transfer.

## Integration work still required
1. Add canonical cross-deck knowledge-component IDs and per-rubric-component results, with explicit prerequisite links. Current adapter is question-objective-level only.
2. Add validated question metadata, explicit hints/exposures, authentic exam-paper marking events, time measurements, user confidence and device-safe event persistence/replay. Existing legacy persistence and multi-device conflict handling have not been verified for the new field.
3. Adopt and calibrate a single production FSRS scheduler; do not activate the prototype half-life model as a competing scheduler. Review queue eligibility currently remains legacy.
4. Implement dynamic candidate generation/selection beyond due-question ranking, adaptive session budgets, backlog management, question validation, and all user-facing controls and Insights views.
5. Connect mobile, exam papers, Maths Helper, course specs, whiteboards, timetable and other surfaces to the same event model, and validate current marking reliability.
6. Classify compatible real exam papers and assessment components, and validate grade estimates and learning efficiency using delayed unseen outcomes. No validated grade prediction or superiority claim is made.
7. Port the two pure modules to the ongoing React/TypeScript rebuild instead of adding duplicate algorithms. The build-time injection is intentionally a legacy-only bridge; retire it after native integration.

Keep all changes on the feature branch until reviewed. Do not merge or deploy simply because the formulas exist.
