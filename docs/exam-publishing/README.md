# Single examination publishing pipeline — qualification gate

This branch is offline prework, not a fourth generation mode. Do not merge the compact experimental PR #118 into the user interface. Keep one Create exam action in the final release, and replace the old modes only after the actual integrated pipeline passes qualification.

## Real archive evidence, 17 December 2026

Pinned archive commit 821bce6237856a035ae141d846c0d57e348c2352 contains 1,444 catalogue entries across 84 cycle/subject groups (about 2.10 GB of referenced PDFs). The English LC Economics pilot indexed 19 files, 854 pages, zero extraction failures, and zero AI calls: workflow 50107402430, artifact 17141418759. The inventory stores hashes, page geometry, fonts, text, drawing paths and image regions. It does not assert that every candidate label match is valid or every archive year is complete. 2021 HL lacks a scheme; 2022, 2024 and 2025 OL lack an English paper in this snapshot.

The measured candidate in lc-economics-hl-2026.json is not approved. The 2021/22 choice rules differ from 2023–26. The 2023/24 schemes print a short-question adjustment that was not located in the 2025/26 extracted text. Resolve from current official evidence before publishing. Written scheme pages must be distinguished from research-study material.

## Reusable pipeline

1. Index the permitted source archive once, with exact component, cohort, language, year, page and source hash. Store all compatible historical evidence, not just the latest paper; flag absent or unreadable records. Extract geometry and classify repeated layout features. The offline inventory does not approve templates automatically.
2. Review one template per distinct examination format. Define static cover and instructions, page roles, prompt regions, answer areas, tables, figure primitives, footer, text style, all question/part IDs, choice/mark rules, and current specification mapping. Use licensed metric-compatible fonts. No official marks of identity.
3. Build question plans and retrieve relevant evidence from all indexed compatible years, keeping the complete curriculum available for validation. A question writer supplies structured content and answers, never HTML/CSS or physical coordinates. Independent checks compare each question against syllabus, source similarity and correct answers; validate marks and choice groups separately. Preserve each completed question group for recovery.
4. Benchmark the actual configured providers with small permitted requests and representative subject questions before selection. Gemini, Groq and OpenRouter code paths exist, but actual key access and quotas are not established for all models. Avoid expensive speculative full-paper retries; respect explicit rate limits, do not treat listing as proof of availability. Different providers can perform bounded text generation or independent checks; no automatic paid route.
5. Compile approved slot content into the measured layout with trusted code, using typed quantitative graphs, maths notation and specialist media renderers as applicable. Reject overflow or unapproved templates. The Python fixed-layout publisher is a reference implementation, not wired to the static React app; production needs a portable renderer or explicitly supported backend with the same contract.
6. Render and parse every page; compare to the approved layout and check completeness. Save both PDFs together and retain validated content, provider receipts and progress on interruption. One user-facing Create exam action only; the engine owns internal routing and recovery.

## Release gate

For every enabled component, inspect actual source layouts and three independent real generated paper/scheme pairs. Confirm marks, choice, curriculum, originality, correct graphs/calculations, readable notation, no clipped text, all assets, actual save and reopen and account isolation. An unapproved subject must not be reported as supported. A successful synthetic renderer test is not a successful live examination. Do not promise universal generation reliability when free provider quotas are external.

## Offline commands

Run the inventory locally against a checked-out archive (no AI requests):
python3 scripts/exam_publishing_inventory.py --archive /path/to/sec-exam-papers-public --out /path/to/exam-inventory

Or use --download to retrieve missing files from the pinned public snapshot. Add --subject economics --cycle lc --language english-version for a focused pass, and repeat --extra-spec for the actual applicable specification paths. For all subjects, map the official specification/cohort registry separately; do not assume one syllabus PDF applies to every year. Install PyMuPDF first. The fixed layout reference publisher also needs fontconfig and the licensed Carlito/Caladea fonts. Its proof-only template must be passed with --proof; it refuses unapproved normal publishing.
