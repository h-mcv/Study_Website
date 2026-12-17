#!/usr/bin/env python3
"""Offline exam publishing evidence, not an automatically approved exam template.

Reads a pinned official archive snapshot or local archive directory. Preserves
every catalogue entry and each page's text/geometry. No AI, credentials, or
writes to the production site. Run subject by subject; cached files are reused.
"""
import argparse
import collections
import gzip
import hashlib
import json
import math
import os
from pathlib import Path, PurePosixPath
import re
import statistics
import sys
import urllib.parse
import urllib.request

import fitz

SNAPSHOT = "821bce6237856a035ae141d846c0d57e348c2352"
ROOT = "https://raw.githubusercontent.com/h-mcv/sec-exam-papers-public/" + SNAPSHOT + "/"
VERSION = 1
MAX_BYTES = 48 * 1024 * 1024


def digest(b):
    return hashlib.sha256(b).hexdigest()


def safe_path(value):
    p = PurePosixPath(value)
    if p.is_absolute() or ".." in p.parts or "\\" in value or not p.parts:
        raise ValueError("Invalid archive path")
    return p.as_posix()


def atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_bytes(data)
    tmp.replace(path)


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def fetch(path, archive, allow_download):
    path = safe_path(path)
    local = archive / path
    if local.is_file():
        if local.stat().st_size > MAX_BYTES:
            raise ValueError("Archive file exceeds limit")
        return local.read_bytes()
    if not allow_download:
        raise FileNotFoundError(path)
    url = ROOT + urllib.parse.quote(path, safe="/")
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "StudyLC-layout-preflight/1"}), timeout=45) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Archive file exceeds limit")
    if path.endswith(".pdf") and not data.startswith(b"%PDF-"):
        raise ValueError("Not a PDF")
    atomic(local, data)
    return data


def number(v):
    v = float(v)
    if not math.isfinite(v):
        raise ValueError("Non-finite PDF coordinate")
    return round(v, 3)


def coords(value):
    return [number(v) for v in value]


def label_meta(row):
    label = str(row.get("label", ""))
    path = str(row.get("file", ""))
    kind = "scheme" if re.search(r"marking.?scheme", label + " " + path, re.I) else "paper"
    lev = next((v for v in ("higher", "ordinary", "foundation", "common") if re.search(r"\b" + v + r" level\b", label, re.I)), "unknown")
    component = re.sub(r"\b(one|two|three)\b", lambda m: {"one": "1", "two": "2", "three": "3"}[m[0]], label.lower())
    component = re.sub(r"\b(?:sec code\s+\d+|marking scheme|english version|irish version|higher level|ordinary level|foundation level|common level|exam paper|question paper|written examination|written paper)\b", " ", component)
    component = re.sub(r"[^a-z0-9]+", " ", component).strip() or "written"
    return kind, lev, component


def page_profile(page):
    # All coordinates in unrotated PDF points, matching PyMuPDF extraction.
    # Rotation and media/crop box are explicit, not normalized away.
    spans, blocks, figures = [], [], []
    for block in page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        if block["type"] != 0:
            continue
        block_id = len(blocks)
        first = len(spans)
        for line in block.get("lines", []):
            for s in line["spans"]:
                if not s.get("text", "").strip():
                    continue
                spans.append({"id": len(spans), "block": block_id, "text": s["text"], "bbox": coords(s["bbox"]),
                              "origin": coords(s["origin"]), "font": s["font"], "size": number(s["size"]),
                              "flags": s["flags"], "color": s["color"], "direction": coords(line["dir"])})
        if len(spans) > first:
            blocks.append({"id": block_id, "bbox": coords(block["bbox"]), "span_ids": list(range(first, len(spans)))})
    for image in page.get_image_info(hashes=False, xrefs=False):
        figures.append({"bbox": coords(image["bbox"]), "pixels": [image["width"], image["height"]]})
    paths = []
    for d in page.get_drawings():
        items = []
        for item in d.get("items", []):
            kind = item[0]
            if kind not in ("l", "re", "c", "qu"):
                continue
            values = []
            for v in item[1:]:
                if isinstance(v, fitz.Quad):
                    values.append([coords(v.ul), coords(v.ur), coords(v.ll), coords(v.lr)])
                elif isinstance(v, (fitz.Point, fitz.Rect)):
                    values.append(coords(v))
                elif isinstance(v, (int, float)):
                    values.append(number(v))
            items.append([kind, *values])
        paths.append({"bbox": coords(d["rect"]), "type": d["type"], "width": number(d.get("width") or 0),
                      "stroke": d.get("color"), "fill": d.get("fill"), "items": items})
    # Candidate answer rules require later visual classification. Long rules
    # can also be table edges, axes or headers; never auto-approve these.
    lines = []
    for path in paths:
        for i in path["items"]:
            if i[0] == "l":
                a, b = i[1:]
                if abs(a[1]-b[1]) <= 0.6 and abs(a[0]-b[0]) >= 85:
                    lines.append([min(a[0], b[0]), a[1], max(a[0], b[0]), path["width"]])
    text = page.get_text("text", sort=True)
    return {"page": page.number + 1, "media_box": coords(page.mediabox), "crop_box": coords(page.cropbox),
            "rotation": page.rotation, "width": number(page.rect.width), "height": number(page.rect.height),
            "text": text, "spans": spans, "blocks": blocks, "image_regions": figures, "vector_paths": paths,
            "horizontal_rule_candidates": lines,
            "review_flags": (["image_or_scan_requires_review"] if not text.strip() and figures else [])
                            + (["rotated_coordinates_require_review"] if page.rotation else [])}


def inspect_pdf(data, metadata):
    if not data.startswith(b"%PDF-"):
        raise ValueError("Not a PDF")
    with fitz.open(stream=data, filetype="pdf") as doc:
        if doc.needs_pass or not 1 <= doc.page_count <= 500:
            raise ValueError("Encrypted or unsupported page count")
        pages = [page_profile(p) for p in doc]
    fonts = collections.Counter()
    for page in pages:
        for s in page["spans"]:
            fonts[(s["font"], s["size"])] += len(s["text"])
    return {"schema": VERSION, "source": metadata, "sha256": digest(data), "bytes": len(data),
            "pages": pages, "page_count": len(pages), "text_chars": sum(len(p["text"]) for p in pages),
            "font_usage": [{"font": k[0], "size": k[1], "characters": n} for k, n in fonts.most_common()],
            "status": "needs-review"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True, help="Local archive or download cache directory")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--download", action="store_true", help="Fetch missing files from pinned public snapshot")
    parser.add_argument("--subject", help="Exact archive subject ID, e.g. economics; omit for all")
    parser.add_argument("--cycle", choices=["lc", "jc"])
    parser.add_argument("--language", help="Exact archive language, e.g. english-version")
    parser.add_argument("--minimum-year", type=int, default=1900)
    parser.add_argument("--extra-spec", action="append", default=[], help="Additional archive-relative specification PDF; repeat as needed")
    args = parser.parse_args()
    manifest = fetch("manifest.json", args.archive, args.download)
    rows = json.loads(manifest)
    if not isinstance(rows, list):
        raise ValueError("Invalid archive manifest")
    selected = [r for r in rows if (not args.subject or r.get("subjectId") == args.subject)
                and (not args.cycle or r.get("level") == args.cycle)
                and (not args.language or r.get("language") == args.language)
                and r.get("year", 0) >= args.minimum_year]
    if not selected:
        raise ValueError("No matching archive entries")
    output = args.out
    output.mkdir(parents=True, exist_ok=True)
    records, failures = [], []
    for row in selected + [{"file": p, "label": "Official course specification", "kind": "spec"} for p in args.extra_spec]:
        path = safe_path(row["file"])
        kind, level, component = label_meta(row)
        if row.get("kind") == "spec":
            kind, level, component = "spec", "n/a", "spec"
        metadata = {"path": path, "archive_snapshot": SNAPSHOT if args.download else None,
                    "cycle": row.get("level"), "subject": row.get("subjectId"), "year": row.get("year"),
                    "language": row.get("language"), "label": row.get("label"), "kind": kind, "level": level, "component_candidate": component}
        dest = output / "profiles" / (path + ".json.gz")
        try:
            data = fetch(path, args.archive, args.download)
            if isinstance(row.get("bytes"), int) and row["bytes"] != len(data):
                raise ValueError("File size differs from catalogue; inspect archive version")
            profile = None
            if dest.exists():
                try:
                    old = json.loads(gzip.decompress(dest.read_bytes()))
                    if old["sha256"] == digest(data) and old["schema"] == VERSION and old["source"] == metadata:
                        profile = old
                except (OSError, KeyError, ValueError):
                    pass
            if profile is None:
                profile = inspect_pdf(data, metadata)
                atomic(dest, gzip.compress(encode(profile), mtime=0))
            record = {**metadata, "sha256": profile["sha256"], "pages": profile["page_count"], "text_chars": profile["text_chars"],
                      "bytes": len(data), "profile": dest.relative_to(output).as_posix(), "status": "needs-review"}
            records.append(record)
            print(f"OK {path} ({record['pages']} pages)", flush=True)
        except Exception as e:
            failures.append({**metadata, "error": str(e)})
            print(f"REVIEW {path}: {e}", file=sys.stderr, flush=True)
    groups = collections.defaultdict(list)
    for r in records:
        if r["kind"] != "spec":
            key = "|".join(str(r[k]) for k in ("cycle", "subject", "level", "language", "component_candidate"))
            groups[key].append(r)
    review = []
    for key, docs in sorted(groups.items()):
        years = []
        for y in sorted(set(d["year"] for d in docs)):
            papers = [d["path"] for d in docs if d["year"] == y and d["kind"] == "paper"]
            schemes = [d["path"] for d in docs if d["year"] == y and d["kind"] == "scheme"]
            years.append({"year": y, "papers": papers, "schemes": schemes,
                          "candidate_pair": len(papers) == len(schemes) == 1})
        review.append({"group": key, "status": "needs-review", "years": years,
                       "note": "Check component, current curriculum cohort, choices and marking structure; never approve using label match alone."})
    summary = {"schema": VERSION, "manifest_sha256": digest(manifest), "archive_snapshot": SNAPSHOT if args.download else None,
               "selected_entries": len(selected) + len(args.extra_spec), "indexed": len(records), "failed": len(failures),
               "pages": sum(r["pages"] for r in records), "documents": records, "failures": failures,
               "review_groups": review, "status": "needs-review"}
    atomic(output / "inventory.json", json.dumps(summary, ensure_ascii=False, indent=2).encode())
    print(json.dumps({k: summary[k] for k in ("selected_entries", "indexed", "failed", "pages", "status")}))
    return 2 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
