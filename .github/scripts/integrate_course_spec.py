#!/usr/bin/env python3
"""Inline the compressed course-spec feature into both app documents.
This script is also run automatically whenever the feature bundle changes."""
import base64
import gzip
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
bundle = (ROOT / "course-spec-feature.js.gz.b64").read_text(encoding="utf-8").strip()
source = gzip.decompress(base64.b64decode(bundle, validate=True)).decode("utf-8")

# Make the first cache lookup visible and keep failures on-screen. Previously the
# initial Supabase request happened before the loading state was rendered, and
# failures there bypassed the function's try/catch entirely.
old_prepare = """async function curriculumPrepareSpecForSubject(subjectId) {
    const subjectRecord = subject(subjectId), spec = curriculumFindSpec(subjectRecord);
    if (!spec) throw new Error('No matching Leaving Certificate specification PDF was found in the LC Specs folder for this subject.');
    const existing = await curriculumLoadSpec(spec, true);
    if (existing) return existing;
    const job = { loading: true, detail: 'Downloading the SEC course specification…', error: '' };
    curriculumRuntime.jobs[spec.id] = job; render();
    try {
        const record = await curriculumBuildSpec(spec, subjectId);
        delete curriculumRuntime.jobs[spec.id];
        render();
        return record;
    } catch (error) {
        delete curriculumRuntime.jobs[spec.id];
        curriculumRuntime.cacheState[spec.id] = 'missing';
        render();
        throw error;
    }
}"""
new_prepare = """async function curriculumPrepareSpecForSubject(subjectId) {
    const subjectRecord = subject(subjectId), spec = curriculumFindSpec(subjectRecord);
    if (!spec) throw new Error('No matching Leaving Certificate specification PDF was found in the LC Specs folder for this subject.');
    const job = { loading: true, detail: 'Checking the saved course specification…', error: '' };
    curriculumRuntime.jobs[spec.id] = job; render();
    try {
        const existing = await curriculumLoadSpec(spec, true);
        if (existing) {
            delete curriculumRuntime.jobs[spec.id];
            render();
            return existing;
        }
        job.detail = 'Downloading the SEC course specification…'; render();
        const record = await curriculumBuildSpec(spec, subjectId);
        delete curriculumRuntime.jobs[spec.id];
        render();
        return record;
    } catch (error) {
        job.loading = false;
        job.error = error && error.message ? error.message : 'The course specification could not be imported.';
        curriculumRuntime.cacheState[spec.id] = 'error';
        render();
        throw error;
    }
}"""
if old_prepare not in source: raise RuntimeError("Could not find exact curriculumPrepareSpecForSubject source block")
source = source.replace(old_prepare, new_prepare);
old_error = """const errorText = curriculumRuntime.cacheState[spec.id] === 'error' ? '<p class="fc-curriculum-warning">The shared cache could not be reached. Check that the course-spec cache function and SQL migration are installed.</p>' : '';"""
new_error = """const errorText = job && job.error ? '<p class="fc-curriculum-warning">Import failed: ' + escape(job.error) + '</p>' : (curriculumRuntime.cacheState[spec.id] === 'error' ? '<p class="fc-curriculum-warning">The shared cache could not be reached. Check that the course-spec cache function and SQL migration are installed.</p>' : '');"""
if old_error not in source: raise RuntimeError("Could not find exact curriculum error message block")
source = source.replace(old_error, new_error);

marker = "/* __SIMPLE_STUDY_CURRICULUM_INJECTED__ */"
compact = r"""
/* Keep curriculum context compact in every 12-question generation request.
   The full specification is parsed and cached separately; only a handful of
   concise descriptors are passed alongside source flashcards. */
if (typeof curriculumBuildGuidance === 'function') {
    const __buildCurriculumGuidance = curriculumBuildGuidance;
    curriculumBuildGuidance = function(cards) {
        const ranked = __buildCurriculumGuidance(cards) || [];
        const compact = [], seenParents = new Set();
        for (const item of ranked) {
            if (compact.length >= 8) break;
            const parentId = String(item.outcomeId || item.id || '');
            const includeOfficial = !seenParents.has(parentId);
            const entry = {
                id: item.id,
                text: String(item.text || '').slice(0, 260),
                officialText: includeOfficial ? String(item.officialText || '').slice(0, 360) : '',
                section: String(item.section || '').slice(0, 100),
                strand: String(item.strand || '').slice(0, 80),
                dimension: item.dimension || 'understanding'
            };
            if (JSON.stringify(compact.concat(entry)).length <= 6200) {
                compact.push(entry);
                seenParents.add(parentId);
            }
        }
        return compact;
    };
}
"""

def integrate(path: str, css_href: str) -> None:
    p = ROOT / path
    html = p.read_text(encoding="utf-8")
    if marker in html:
        # Refresh the inlined feature source on every workflow run. The compact
        # wrapper is a separate block immediately after the source.
        start = html.index(marker) + len(marker)
        compact_marker = "/* Keep curriculum context compact in every 12-question generation request."
        end = html.index(compact_marker, start)
        html = html[:start] + "\n" + source + "\n\n" + html[end:]
    else:
        anchors = [
            "\n            render();\n            handleSpotifyCallback();",
            "\n            render();"
        ]
        at = max((html.rfind(a) for a in anchors), default=-1)
        if at < 0:
            raise RuntimeError(f"Could not find final render() insertion point in {path}")
        payload = "\n" + marker + "\n" + source + "\n" + compact + "\n"
        html = html[:at] + payload + html[at:]
    css_id = 'id="simple-study-course-spec-style"'
    if css_id not in html:
        link = f'<link rel="stylesheet" href="{css_href}" {css_id}>\n    '
        html = html.replace("</head>", "    " + link + "</head>", 1)
    p.write_text(html, encoding="utf-8")

integrate("index.html", "course-spec-feature.css")
integrate("mobile/index.html", "/course-spec-feature.css")
print("Course-specification JavaScript and stylesheet integrated into desktop and mobile HTML.")
