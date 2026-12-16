# AI exam generator — release acceptance and outstanding design issues

Status: NOT accepted for production as of 2026-12-16. Production saved paper count observed: 0. Passing mocked tests, successful deployment, and HTTP 200 responses are not successful examination generation.

## Evidence and risk register

| Priority | Finding | Required resolution |
|---|---|---|
| P0 | Real full-document generation has returned invalid layouts twice. The exact rejection was not recorded on the deployed version. | Validate a live output against the same production decoder. Retain safe diagnostic paths and timing; do not log source or student content. |
| P0 | The AI is required to produce thousands of low-level drawing coordinates together with the complete question content and marking scheme. | Replace coordinates for repeated layout elements with compact semantic primitives and deterministic page composition, using distinct reference-specific templates. Preserve full-document reasoning, not per-question AI calls. |
| P0 | Mark metadata is separate from the printed text and the two can disagree even when arithmetic validates. | Use shared stable question/part IDs and a canonical content/mark ledger, bind both rendered documents to it. Verify every question appears with correct marks and each assessed part has its worked answer and scheme. |
| P0 | Gemini checks the JSON draft, not the finished PDF. | Parse and render every final page; compare page sizes, content, placement, answer space, diagrams and marking conventions against the original reference. An independent content audit must solve the actual questions. |
| P0 | Existing fixture tests mock AI, PDF content, or canvas. | Complete a live test with real PDFs, actual Gemini responses, actual rendering, save and reopen of both documents using a dedicated test account. |
| P1 | The generator selects a first component and may silently fall back to a different level. Historical templates may not match the student's revised curriculum cohort. | Require exact level/component and cohort compatibility, choose from verified supported templates, clearly reject unsupported new curricula. |
| P1 | Five complete PDFs are resent at each stage. The same content and coordinates may be output twice when repairs are requested. | Reuse provider-supported context or stable file references where supported; patch only affected fields. Measure input/output tokens and actual elapsed times separately for each stage. |
| P1 | The pending ticket survives only within one browser session and completed stages are not checkpointed. Resuming a review can regenerate the original paper. | Persist bounded account-scoped validated checkpoints and reuse them on reconnect. Cancellation must not save a partial exam or another account's draft. |
| P1 | The current renderer only supports text, lines, boxes and ellipses; Unicode fallback is rasterized. It cannot reliably reproduce complex mathematics, music notation, rich diagrams or external source material. | Make supported rendering features explicit; use mathematical notation, safe vector diagram primitives and subject-specific templates; fail closed on unsupported resources. |
| P1 | A valid JSON schema does not enforce cross-field totals, visual completeness or correct solutions. | Keep schema, arithmetic checks, geometry checks, semantic verification and actual PDF acceptance separate. |
| P2 | Provider availability, background jobs, quota, cancellation and retention are external dependencies. | Verify actual model access and background/document/structured-output compatibility on configured key, classify errors, enforce bounded retries and capture telemetry. |

## Acceptance matrix

Do not mark feature complete until every supported component is qualified. Start with LC Economics (structured short/long questions), Mathematics Paper 1 and Paper 2 (notation and answer areas), English (long source passages/essay choices), Spanish (reading and writing), Physics (diagrams and calculations, correct cohort). Music requires explicit notation support before claiming it works.

For each component, perform at least three independent live generations with the actual matching official PDF pairs and curriculum. Record source years, component, level, language, curriculum, model, input/output token usage where exposed, per-stage duration and request count. Inspect both rendered PDFs. Check page dimensions, legible typography, no clipping/overlap, correct page order, all choices and marks, no copied questions or missing required source material, complete marking scales and independently correct worked solutions. Save and reopen in the viewer, reload the browser, verify the marking scheme links, sync and restore on another session. Exercise cancellation, expired jobs, network recovery and account changes. Do not equate any single successful generation with universal reliability.

## Live testing

Use a preprovisioned, confirmed disposable account with admin-assigned app_metadata.stage_one_fixture=true. Keep credentials in masked CI secrets, never source code. Use the actual endpoint with real references. Do not use a real student's account or publish private keys. A live acceptance run must fail if credentials are absent, provider output is invalid, content checks fail, or rendered PDFs are missing. Export paired PDF artifacts for visual inspection; do not publish them as official documents.

Current branch implements precise contract diagnostics, optional-style normalization, fractional marks, blank pages, and targeted patches. These are incremental reliability changes; they do not complete the P0 acceptance requirements.
