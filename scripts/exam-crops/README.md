# Structured exam crop pilot v0.6.2

Local continuation of the Downloads v0.2 blind pilot. Use original, text-based LC Higher Level English-language PDFs, including a matching scheme. The output folder must be new. No API key, coordinates or legacy plans are required.

From this directory, with Python 3.12 installed, run

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python blind_pilot.py --paper /path/to/paper.pdf --scheme /path/to/scheme.pdf --out results/new-run
.venv/bin/python audit.py results/new-run
```

Open `review.html` inside the output. Check the original against each question, diagram, working area and scheme. The ZIP includes the originals. Keep it private. Output stays under the ignored results folder when using the command above.

The Maths detector recognises both single-line and split component covers. It follows ruled continuation pages with a scale and aligned part label. Review shared units together. The same source cell can appear in several PDFs. In report.json, leaf scopes list markingUnitMembers and schemeScales. Never add sibling marks for a shared cell. The audit checks source and crop hashes, readable PDFs, single leaf scales and root totals where a printed mark count is detected. It cannot prove correct alignment or find every omission.

All crops remain candidates. Scans, untested layouts, topic classification, dependencies and grading need further work. Legacy plan files support export regressions only. Run `python -m unittest discover` in the environment with STUDYLC_REAL_REPLAY pointing to the 2021 Paper 2 originals folder for the optional real regression.

## Batch review

Run each paper into its own new subfolder. Run `python audit.py results/batch/*/` on those folders, then `python review_batch.py results/batch` to create a new local `queue.html`. The queue groups warnings by cause and links directly to the affected candidate PDFs. The report retains individual warnings even when several leaves share a marking cell.

Version 0.4.2 recognises component covers confirmed by a following structure heading, partial groups of roman numerals, repeated table headings with unlabelled continuations, figure overlap and same-page setup after explicit continuation notices. A scale such as `10?` records the maximum from a printed progression whose letter was absent. It requires review. Formula font boxes can overlap table rules. The audit uses fragment centres for scale attribution and keeps possible visual cuts flagged separately. Topic matches are lexical suggestions only.

## Additional subjects

Use one paper and its matching official scheme. Tested Higher Level layouts include Physics, Chemistry, Biology and Economics from 2024 and 2025, plus Engineering, Construction Studies and Agricultural Science from 2022 and 2023. Biology Sections A/B and Section C are separate inputs. Keep each run in a separate folder. A 2024 Section C paper was unavailable in the local archive.

The detector matches numbered roots, keeps the full question and scheme, and pairs two levels of consecutive letters and Roman numerals in either order. The printedLabel and parent fields disambiguate labels. If a level is unsafe, use the intact parent. Explicit A/B alternatives within a repeated marking label remain together. A missing printed question in both sources can still escape detection. Check the original sitting and elective choices. Maths scales and automatic result previews do not apply to these profiles.

To review text and graphic boundaries, run `python review_edges.py results/edges.pdf results/batch/*/`. This renders source strips with red lines at the proposed cuts and deduplicates shared boundaries. Choose a new PDF name. Compare both sides of each line and check the whole prompt before using a snippet independently.

## Checking nested parts and shared figures

Use `python review_batch.py results/new-batch results/previous-batch` to compare previously whole questions in identically named paper folders. The review queue checks both source hashes before comparing and lists the newly split and remaining whole questions separately.

For a separate right-hand diagram the detector checks for a clear vertical gutter before isolating the figure. The figure is supplied with each lettered or Roman part and flagged for inspection. Check caption completeness and whether a previous response is needed. Construction Studies whole-question schemes include corresponding performance criteria pages. Use the whole scheme for mark allocation. Engineering summary tables and Agricultural Science project guidance are excluded from question snippets.

## Topic review

The classifier in `topics.py` matches subject-specific phrases in the printed question and its visible context. `topicEvidence` records the first normalized phrase for each label and its source. Prompt evidence takes precedence. Neither marking text nor the year or question number supplies a topic. These are suggestions and do not establish curriculum alignment.

For trusted local aligned-part reports, run `python refresh_topics.py results/previous results/current` with fresh output subfolders. The refresh copies the original PDFs, rebuilds the report, review and ZIP, and preserves unrelated warnings. Reports with an attached course specification need fresh extraction. Then run `python topic_review.py results/current results/previous` and open `results/current/topics.html`. The comparison checks source and crop hashes for matching folders. Use the original status and evidence filters to isolate previously unlabelled or context-only matches.

The 2024–2026 layouts also cover Business Section 1, Applied Mathematics and combined Physics and Chemistry. Business excludes the blank answerbook and other scheme sections. Applied Mathematics stays at whole-question granularity because scenarios can change between consecutively numbered parts. The combined paper uses printed section headings to select the relevant discipline. The expected root counts apply only to these tested layouts.

### Reviewing inherited labels

Run `python score_context.py results/v084` to compare reports against context-review.csv. The cohort contains the 94 previously unlabelled v063 scopes with context-only evidence in v072. Each row represents one snippet, including parent and child scopes where both exist. The reviewed column records my assessment of topics directly tested, allowing multiple labels separated by pipes. An exact match has the same set, a partial match shares at least one label, and a miss shares none. A setting or incidental example alone does not qualify. The scorer checks crop hashes and never supplies labels to the classifier. These judgements informed rule development and are unsuitable for estimating unseen accuracy.

### Question types

Each report scope has a questionFile and a separate schemeFile when matched. Filter to level `leaf` to avoid including both a group and its children. A leaf may still be a whole question. Read the flags before using it. Shared diagrams, instructions and answer spaces may be included.

`questionTypeEvidence` maps suggested tasks to matched phrases. Multiple commands can produce multiple tasks. An empty map means no task recognised. A trailing command such as “Calculate” can apply to an enumerated subpart. Topic and task labels serve different purposes. Neither infers difficulty. The offline topics.html review supports filtering by both.

`python score_primary.py results/v088` checks whether a selected topic appears anywhere in the suggestions for each of 24 fixed leaves. These were sampled with seed 185 per report, then reviewed during development. This checks inclusion only and does not measure spurious labels or generalisation.

### Crop and difficulty review

Use `python topic_review.py results/new-run` for a new batch or supply a second folder only for reclassification of identical crops. Use `python review_batch.py results/new-run results/previous` to compare changed splits. Choose Leaf to hide parent questions. No warnings indicates only that the automated checks did not flag the crop.

For Engineering, repeated option labels separated by OR remain in one part when both sources identify the same choice. A shared drawing can be stored as several touching image strips. The splitter joins these before checking column boundaries. Check the labels, full diagram and any required prior answer before using a snippet.

The experimental difficultyEstimate includes a reason. Short recall tasks can be Easy, applied tasks Medium, proofs and some mixed calculations Hard. Groups, flagged cuts, known dependencies, paired alternatives and tasks without clear evidence can remain Unrated. This simple wording heuristic has no calibration against student outcomes. Do not use it as an assessment of ability.

### Earlier prompts and side drawings

The shared material filter in topics.html shows four overlapping categories. “Earlier prompt included” links the source question, “Prerequisite review” means the student may still need a result, design or choice, and “Image inside crop” checks geometric containment only. “Diagram review” keeps uncertain images or labels visible. An earlier prompt can be included while the result remains unknown. No marking scheme solution is inserted into the student PDF. The report records includedQuestionKeys and figureCheck. audit.py checks sibling order and coverage of the source regions in the rendered question.

### Standalone practice and manual exceptions

The pilot keeps original task IDs, crops and dependency flags. For supported dependencies the optional practice entry lists the tasks in order, their marking cells, and the paths and hashes of two additional PDFs. Use the exercise PDF with its own separate practice scheme. Reference exercises use earlier printed data without requiring the earlier answer. Independent exercises use an alternative permitted by the question. Paired exercises ask the student to do the linked work in order. A paired exercise can include more than two tasks. Maths schemes include a shared cell once only when every task using it is present.

For a fresh batch directory containing one report folder per input, run `python -B review_batch.py results/new-batch`, `python -B practice_review.py results/new-batch` and `python -B audit.py results/new-batch/*/`. Open practice.html for exercises and manual.html for unresolved dependencies and crop checks. The audit compares embedded image sequences with the source snippets. These checks do not certify semantic completeness or difficulty.

### Mainstream layout pilot (v106)

The local pilot also accepts matched Ordinary Level sources where the layout is supported. New whole-question profiles cover Accounting, Home Economics Section A and Geography Part One. Geography needs twelve answers in a ruled two-column grid. Supply separate maps and aerial photographs before using flagged questions. English Paper 1 uses Q1–Q3 for complete passages with both tasks and Q4 for the seven composition choices together. These IDs describe groups, not individual assignments. Maths accepts P1/P2 model solution headers and preserves shared marking cells.

For failures without a report, put a JSON array of objects with string fields `paper` and `reason` in the batch folder as `manual-exceptions.json` before running `practice_review.py`. The manual page includes these alongside checks for missing schemes and external maps.

### Resumable local bank

From this directory on the StudyLC Mac, run both commands in order. The first resumes extraction and the second audits the current outputs and builds the review pages.

```sh
~/Downloads/studylc-env/bin/python -B bank.py results/bank01
~/Downloads/studylc-env/bin/python -B bank_review.py results/bank01
```

Open `results/bank01/index.html`. Use the inventory and linked pages for active results. Earlier revisions can remain on disk. A successful extraction can still have audit findings, shared marking units, missing topics or crop warnings.

The runner reads `~/sec-exam-papers-public` and `~/Downloads/SEC-Markings` and optional schemes in `results/bank01/supplemental` following the same scheme folder convention. Bilingual papers use the English scheme candidate. Ambiguous or absent matches go to review. A local lock excludes simultaneous runners. Use `--workers 2` to reduce CPU usage. Per-pair state and completed folders survive interruption. Changed input hashes create new outputs. Retry failed layouts with e.g. `--retry '^jc/science/'`. Use a fresh output directory or advance the affected layout revision in bank.py to regenerate successful pairs after parser changes. Run bank_review.py after extraction completes.

Junior Cycle profiles retain whole questions with a verified numbered sequence. Geography may require external resources. LC Geography Part Two stores the essay options together as Q13, including the shared rubric. Computer Science supports the A/B booklet. Treat topic matches as suggestions.

### Language candidates

The language parser uses printed paper and scheme section sequences for English, Irish, French, German, Italian and Spanish. Where Junior Cycle numbering matches throughout a section, Q1A, Q1B etc. are sequential internal keys within that section. Consult printedLabel for the original question number. Unsplit passages and common marking rubrics stay together. The section topic identifies the assessed skill or heading. Items flagged requires-listening-audio need the original recording. Audio is not extracted. Supplemental PDFs from Downloads/sec-exam-papers-public are local copies of verified marking schemes in bank01/supplemental, using the same subject and level code convention as the primary scheme folder.

### Paired tasks and Later Modern History

Use the active inventory with each report's children list. Parent IDs remain available for review. A language task records both printedLabel and pairedPrintedLabel because the original headings can differ. The question PDF includes shared introductory material and, for explicit English composition references, the referenced text. Check that the passage is sufficient before publishing. Some tasks still contain choices or multiple related parts. A missing, repeated or conflicting sequence can keep the whole section together.

LC Later Modern History retains the documents with the source questions. Ireland and Europe topics use separate Q2 and Q3 prefixes. Higher Level essays get individual children when both sources have four matching numbers. Their schemes include the general criteria after the essay notes. Ordinary Level topics remain grouped. Shared Maths scales cover multiple parts and must be counted only once. Keep sibling solutions out of student previews.

### Topic bank export

After running bank_review.py, run python -B export_topics.py results/bank01 /path/to/new/questions-v1 in a separate mirror checkout. Use a new output directory. Review the staged paths and publication rights before pushing. The exporter includes paired leaves with an exact candidate match, a suggested topic, a single marking unit, clean ancestor chain and no review flags or dependencies. It verifies both PDF hashes. Candidates have no official topic verification. The index contains source page numbers and a path-derived ID independent of parser revision suffixes. The site uses the matching Git commit in study-prep/topic-bank.js. Retain the previous revision for rollback.

Listening task splits retain the audio requirement. Their printed labels do not establish recording timestamps. Review against the original recording before use.

### Rebuilding answer fields for the topic bank

Use a local copy of the exact published archive, its questions-v1 directory and matching bank01 reports. Install the site's npm dependencies and Playwright Chromium. From the repository root run

```sh
python3 scripts/exam-crops/map_fields.py "$BANK" "$ARCHIVE/questions-v1/index.json" > /tmp/field-plan.json
node scripts/exam-crops/source_fields.mjs "$ARCHIVE" /tmp/field-plan.json /tmp/field-pages.json
python3 scripts/exam-crops/map_fields.py "$BANK" "$ARCHIVE/questions-v1/index.json" /tmp/field-pages.json
```

Regenerate when publishing new crops or changing the full-paper detector. The first step plans unique source pages. Chromium uses the same pinned PDF.js version and scanSourcePage as the archive editor. The last step verifies each snippet digest and projects answer fields into the final question-only regions, skipping shared context and separate answer-book layouts. Only commit the resulting source-fields.json, never the temporary files. Each row gives the output page, checkbox flag, left, top, right, bottom, relative line height and indentation in percentages. An empty list requests a separate writing area.
