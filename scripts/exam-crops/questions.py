"""Build the site's question bank from the local split.

Whole questions are what students browse and print. Every question also keeps its
parts, with their own position, earlier material and marking scheme, so study
mode can ask one part on its own. Nothing is cut into new PDFs: the site draws
each region from the original paper in the public archive.

  extract  BANK ARCHIVE   read the split reports into results/questions.json
  todo     OUT            write the untagged questions as compact text
  tag      LABELS...      add reviewed topic labels to topic-tags.json
  build                   write preview/src/features/papers/bank/

Run with -B from this folder. See TOPICS.md.
"""
import collections
import hashlib
import json
import os.path
import re
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = HERE / 'results' / 'questions.json'
LISTS = HERE / 'topic-lists.json'
TAGS = HERE / 'topic-tags.json'
OUT = HERE.parents[1] / 'preview/src/features/papers/bank'
# Courses first examined in 2027. Earlier papers belong to the course before.
NEW_COURSE_FROM = {'biology': 2027, 'business': 2027, 'chemistry': 2027, 'physics': 2027}


def norm(text):
    text = unicodedata.normalize('NFKC', text).replace('Ɵ', 'ti').replace('Ʃ', 'tt').replace('Ō', 'ft')
    text = re.sub(r'\.{4,}|_{3,}|…{2,}|[\uf000-\uf8ff]', ' ', text)
    text = re.sub(r'Leaving Certificate(?: Examination)?,? 20\d\d|Page \d+ of \d+|Do not write on this page\.?', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def uid(paper, key):
    return hashlib.sha256((paper + '#' + key).encode()).hexdigest()[:24]


def compact(regions):
    return [[r['page'], *(round(v, 2) for v in r['rect'])] for r in regions]


def visible(regions):
    """Drop slivers too short to hold a line of print."""
    return [r for r in regions if r[4] - r[2] >= .3]


def merged(regions):
    """Join pieces that touch on the page, so a drawing is not sliced."""
    out = []
    for r in regions:
        last = out[-1] if out else None
        if last and last[0] == r[0] and last[1] == r[1] and last[3] == r[3] and abs(r[2] - last[4]) < .02:
            last[4] = r[4]
        else:
            out.append(list(r))
    return out


def marks_on(page):
    """Boxes of everything printed on a page, in percent of the page."""
    boxes = [s['bbox'] for b in page.get_text('dict')['blocks'] for line in b.get('lines', [])
             for s in line['spans'] if s['text'].strip()]
    boxes += [i['bbox'] for i in page.get_image_info()]
    for d in page.get_drawings():
        # White backgrounds and frames around the whole page are not content.
        if (d['type'] == 'f' and d.get('fill') == (1.0, 1.0, 1.0)) or d['rect'].height > page.rect.height * .9:
            continue
        boxes.append(tuple(d['rect']))
    w, h = page.rect.width, page.rect.height
    return [(x0 / w * 100, y0 / h * 100, x1 / w * 100, y1 / h * 100) for x0, y0, x1, y1 in boxes]


def trim(doc, regions, cache):
    """Cut the blank space above and below each region; drop empty ones."""
    out = []
    for number, x0, y0, x1, y1 in regions:
        page = doc[number - 1]
        # Sideways pages report positions before they are turned.
        if page.rotation:
            out.append([number, x0, y0, x1, y1])
            continue
        if number not in cache:
            cache[number] = marks_on(page)
        inside = [(max(b[1], y0), min(b[3], y1)) for b in cache[number]
                  if b[2] > x0 and b[0] < x1 and b[3] > y0 and b[1] < y1]
        if not inside:
            continue
        top, bottom = max(y0, min(a for a, _ in inside) - .7), min(y1, max(b for _, b in inside) + .7)
        out.append([number, x0, round(top, 2), x1, round(bottom, 2)])
    return out


PICTURED = re.compile(r'\b(?:diagram|picture|image|photo(?:graph)?|figure|graph|map|drawing|shown|right)s?\b', re.I)


def whole_pictures(doc, own, wording, cache):
    """Side pictures that a part's own band shows only a piece of.

    Parts are cut in horizontal bands, so a tall drawing beside two parts is
    sliced. A part that shows most of it, or speaks of a picture, also gets the
    whole drawing at its own width. A sliver that only spills in is left alone."""
    out = []
    for number, _, top, _, bottom in own:
        page = doc[number - 1]
        if page.rotation:
            continue
        w, h = page.rect.width, page.rect.height
        boxes = []
        if number not in cache:
            # Slow to read, and every part of a question asks for the same page.
            cache[number] = page.get_image_info()
        for image in sorted(cache[number], key=lambda i: i['bbox'][0]):
            x0, y0, x1, y1 = image['bbox']
            box = [x0 / w * 100, y0 / h * 100, x1 / w * 100, y1 / h * 100]
            # Pictures standing side by side are one drawing.
            for other in boxes:
                if box[1] < other[3] and box[3] > other[1] and box[0] - other[2] < 8:
                    other[:] = [min(other[0], box[0]), min(other[1], box[1]), max(other[2], box[2]), max(other[3], box[3])]
                    break
            else:
                boxes.append(box)
        for x0, y0, x1, y1 in boxes:
            tall = y1 - y0
            shown = min(bottom, y1) - max(top, y0)
            if tall > 6 and x1 - x0 < 60 and 2 < shown < tall - 3 and (shown > tall * .5 or PICTURED.search(wording)):
                region = [number, round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)]
                if region not in out:
                    out.append(region)
    return out


def question_title(label):
    label = norm(label)
    found = re.match(r'^(?:Question|Ceist)\s*(\d+)|^(\d+)\.', label)
    return 'Question ' + (found[1] or found[2]) if found else label[:60]


def part_label(label):
    label = norm(label)
    if found := re.match(r'^(\([a-z]+\)|\([ivx]+\)|\d+\.)', label, re.I):
        return found[1]
    if found := re.match(r'^(QUESTION [A-Z])', label, re.I):
        return found[1].title()
    return label[:30]


def section(paper):
    name = paper.split('/')[-1]
    for mark, title in (('paper-one', 'Paper 1'), ('paper-two', 'Paper 2'), ('section-c', 'Section C'),
                        ('section-1', 'Section 1'), ('part-1', 'Part 1')):
        if mark in name:
            return title
    return ''


def extract(bank, archive):
    import fitz
    from blind_pilot import inspect, text_for
    from refine import refine
    from split import POETS, SPLIT, before_next_intro, divide

    manifest = json.loads((archive / 'manifest.json').read_text())
    public = {}
    for item in manifest:
        path = archive / item['file']
        if path.is_file():
            public.setdefault(hashlib.sha256(path.read_bytes()).hexdigest(), item['file'])
    questions, skipped = [], collections.Counter()
    unsplit = collections.Counter()
    for pair in json.loads((bank / 'inventory.json').read_text()):
        if pair.get('reason') or pair.get('duplicate'):
            continue
        report = json.loads((bank / 'pairs' / pair['key'] / 'report.json').read_text())
        paper, scheme = public.get(report['paperSha256']), public.get(report['schemeSha256'])
        if not paper or not scheme:
            skipped['not in the public archive'] += 1
            continue
        cycle, _, year, name = pair['paper'].split('/')
        level = re.search(r'(higher|ordinary|foundation|common)-level', name)
        if not level:
            skipped['no level'] += 1
            continue
        subject = report['subject']
        if subject == 'business' and cycle == 'jc':
            subject = 'business studies'
        with fitz.open(archive / paper) as pd, fitz.open(archive / scheme) as sd:
            pp, sp = inspect(pd), inspect(sd)
            regions = refine(pp, sp, report['scopes'], report['subject'], cycle)
            nodes = {s['key']: s for s in report['scopes']}
            paper_marks, scheme_marks, pictures = {}, {}, {}
            for root in (s for s in report['scopes'] if not s['parent']):
                key = root['key']
                whole, _, marking = regions[key]
                if not whole:
                    continue
                leaves = []
                stack = [key]
                while stack:
                    node = nodes[stack.pop()]
                    if node['children']:
                        stack.extend(reversed(node['children']))
                    else:
                        leaves.append(node)
                found = []
                for leaf in leaves:
                    own, context, answer = regions[leaf['key']]
                    if not own:
                        continue
                    chain, node = [], leaf
                    while node['parent']:
                        chain.append(part_label(node['printedLabel']))
                        node = nodes[node['parent']]
                    found.append(dict(leaf=leaf, key=leaf['key'], label=''.join(reversed(chain)), own=own,
                                      context=context, answer=answer, shared=False))
                # Layouts the first pass leaves whole are divided here.
                if len(found) == 1 and (cycle, subject) in SPLIT:
                    one = found[0]
                    divided = divide(pp, sp, whole, marking, subject, cycle, question_title(root['printedLabel']))
                    if isinstance(divided, str):
                        unsplit[cycle, subject, divided] += 1
                    else:
                        found = [dict(d, leaf=one['leaf'], key=one['key'] + d['suffix'], whole=one['key'],
                                      context=one['context'] + d['context']) for d in divided]
                # English's prescribed poetry is one part holding a question on each poet.
                if (cycle, subject) == ('lc', 'english'):
                    for index, one in enumerate(found):
                        if POETS not in text_for(pp, one['own'])[:120]:
                            continue
                        divided = divide(pp, sp, one['own'], one['answer'], subject, cycle, POETS)
                        if isinstance(divided, str):
                            unsplit[cycle, subject, 'poets: ' + divided] += 1
                            continue
                        found[index:index + 1] = [
                            dict(d, leaf=one['leaf'], key=one['key'] + d['suffix'], whole=one['key'],
                                 context=one['context'] + d['context']) for d in divided]
                        break
                # A scheme reprints what opens the next part; that is not this part's answer.
                for one, after in zip(found, found[1:]):
                    before, later = text_for(pp, one['context']), text_for(pp, after['context'])
                    if one['answer']:
                        same = len(os.path.commonprefix([before, later]))
                        if same < len(before) and later[same:same + 1] != '\n':
                            same = later.rfind('\n', 0, same) + 1  # they differ part way along a line
                        one['answer'] = before_next_intro(sp, one['answer'], later[same:])
                parts = []
                for one in found:
                    leaf, own, context = one['leaf'], one['own'], one['context']
                    flags = ' '.join(leaf['flags'])
                    text = norm(text_for(pp, own))
                    needs_earlier = bool(leaf['externalDependencies']) or 'standalone-prerequisite' in flags \
                        or bool(re.search(r'\bhence\b|your (?:answer|graph|value|result|table)s?\b|'
                                          r'\b(?:in )?part \([a-z]\)|\b(?:calculated|found|drawn) (?:above|in)\b', text, re.I))
                    part = dict(
                        id=uid(pair['paper'], one['key']), key=one['key'], label=one['label'],
                        regions=trim(pd, merged(compact(context)
                                                + (whole_pictures(pd, compact(own), text, pictures) if 'whole' in one else [])
                                                + compact(own)), paper_marks), own=compact(own),
                        scheme=trim(sd, compact(one['answer']), scheme_marks), text=text,
                        context=norm(text_for(pp, context)) if context else '',
                        audio='requires-listening-audio' in flags, needs=needs_earlier,
                        shared=one['shared'] or 'shared-marking-unit' in flags)
                    if 'whole' in one:
                        part['whole'] = uid(pair['paper'], one['whole'])
                    parts.append(part)
                flags = ' '.join(f for s in [root, *leaves] for f in s['flags'])
                text = norm(text_for(pp, whole))
                marks = re.search(r'\((\d{1,3})\s*(?:marks?|marc|mharc)\)', norm(root['printedLabel'] + ' ' + text[:300]), re.I)
                questions.append(dict(
                    id=uid(pair['paper'], key), cycle=cycle, subject=subject, year=int(year), level=level[1],
                    paper=paper, scheme=scheme, key=key, title=question_title(root['printedLabel']),
                    section=section(paper), marks=int(marks[1]) if marks else 0,
                    regions=trim(pd, merged(compact(whole)), paper_marks),
                    schemeRegions=trim(sd, merged(compact(marking)), scheme_marks),
                    text=text, parts=parts,
                    material='map' if 'external-map' in flags else 'booklet' if 'source-booklet' in flags else ''))
    WORK.parent.mkdir(parents=True, exist_ok=True)
    WORK.write_text(json.dumps(questions, ensure_ascii=False, separators=(',', ':')))
    print(len(questions), 'questions,', sum(len(q['parts']) for q in questions), 'parts', dict(skipped))
    for (cycle, subject, reason), count in sorted(unsplit.items()):
        print(f'  left whole: {count:3} {cycle} {subject}: {reason}')


def lists_for(question, lists):
    """The Studyclix topic list for this question's subject, level and course."""
    levels = lists.get(question['cycle'] + '/' + question['subject'], {})
    level = question['level']
    old = question['year'] < NEW_COURSE_FROM.get(question['subject'], 9999)
    wanted = [level + '-old-course', level] if old else [level + '-new-course', level]
    if level == 'foundation':
        wanted += ['ordinary-old-course', 'ordinary']
    for name in wanted + ['common']:
        if levels.get(name):
            return levels[name]
    seen = []
    for name, topics in levels.items():
        if 'new-course' not in name:
            seen += [t for t in topics if t not in seen]
    return seen


def groups(questions, lists):
    """Questions that share a subject and topic list, in a stable order."""
    out = collections.OrderedDict()
    for q in sorted(questions, key=lambda q: (q['cycle'], q['subject'], q['level'], -q['year'], q['paper'], q['id'])):
        topics = lists_for(q, lists)
        if topics:
            out.setdefault((q['cycle'], q['subject'], tuple(topics)), []).append(q)
    return out


def todo(out, width=90, stem=120):
    questions = json.loads(WORK.read_text())
    lists = json.loads(LISTS.read_text())
    tags = json.loads(TAGS.read_text())['topics'] if TAGS.exists() else {}
    out.mkdir(parents=True, exist_ok=True)
    index, number = {}, 0
    for n, ((cycle, subject, topics), members) in enumerate(groups(questions, lists).items()):
        members = [q for q in members if any(p['id'] not in tags for p in q['parts'])]
        if not members:
            continue
        lines = [f'## {cycle} {subject} ({members[0]["level"]})',
                 'TOPICS ' + ' | '.join(f'{i + 1}={t}' for i, t in enumerate(topics))]
        for q in members:
            number += 1
            index[number] = dict(topics=list(topics), parts=[p['id'] for p in q['parts']])
            parts = q['parts']
            if subject in ('french', 'german', 'italian', 'spanish', 'irish'):
                lines.append(f'{number} {q["title"][:30]} ({len(parts)}) :: {q["text"][:240]}')
                continue
            if len(parts) == 1:
                lines.append(f'{number} {q["title"][:40]} :: {q["text"][:stem + width * 2]}')
                continue
            lead = parts[0]['context'] or q['text']
            lines.append(f'{number} :: {lead[:stem]}')
            lines += [f'  {p["label"]} {p["text"][:width]}' for p in parts]
        (out / f'{n:03d}-{cycle}-{subject.replace(" ", "-")}-{members[0]["level"]}.txt').write_text('\n'.join(lines) + '\n')
    (out / 'index.json').write_text(json.dumps(index))
    print(number, 'questions to tag')


def tag(out, files):
    """Label lines: NUMBER PARTS, one field for all parts or one per part,
    separated by '/'. A field is topic numbers joined by ',', '0' for none,
    with a trailing '*' when the part needs an earlier answer."""
    index = json.loads((out / 'index.json').read_text())
    data = json.loads(TAGS.read_text()) if TAGS.exists() else {'topics': {}, 'needsEarlier': []}
    needs, errors, done = set(data['needsEarlier']), [], 0
    for file in files:
        for line in Path(file).read_text().split('\n'):
            for entry in filter(None, (e.strip() for e in line.split(';'))):
                number, _, value = entry.partition(' ')
                item = index.get(number)
                fields = value.replace(' ', '').split('/')
                if not item or not value or len(fields) not in (1, len(item['parts'])):
                    errors.append(f'{entry!r}: ' + ('unknown question' if not item else f'needs 1 or {len(item["parts"])} fields'))
                    continue
                if len(fields) == 1:
                    fields = fields * len(item['parts'])
                for part, field in zip(item['parts'], fields):
                    if field.endswith('*'):
                        needs.add(part)
                        field = field[:-1]
                    picked = [int(v) for v in field.split(',') if v]
                    if not picked or any(v < 0 or v > len(item['topics']) for v in picked):
                        errors.append(f'{entry!r}: topic out of range')
                        break
                    data['topics'][part] = [item['topics'][v - 1] for v in picked if v]
                done += 1
    data['needsEarlier'] = sorted(needs)
    TAGS.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n')
    print(done, 'questions tagged,', len(data['topics']), 'parts in total')
    for e in errors:
        print('ERROR', e)


# Wording that points back at something the student produced in an earlier part.
# A false match only means that part is not asked on its own.
EARLIER = re.compile(
    r'\bhence\b|\byour (?:previous )?(?:answer|graph|value|sketch|table|diagram above)'
    r'|\b(?:in|from|to) parts? \(?[a-h]\b|\bparts? \([a-h]\)(?:\([ivx]+\))? above'
    r'|\b(?:named|chosen|identified|selected|mentioned|given) (?:by you )?(?:in (?:\(|part)|above)'
    r'|\byou (?:named|chose|have (?:named|chosen|identified|selected))\b'
    r'|\b(?:this|these|that) (?:type|method|structure|value|answer|result|company|model)\b', re.I)


def leans_back(index, part):
    """A later part whose own wording refers to earlier work."""
    return index > 0 and bool(EARLIER.search(part['text']))


# Wording that sends the student to something printed outside the paper.
SEPARATE = (('sheet', r'on the loose sheet'),
            ('map', r'\b(?:map|legend|photograph)s?\b[^.]{0,60}?(?:accompanying (?:the|this) paper|supplied separately)'))


def separate(question):
    return question['material'] or next(
        (kind for kind, pattern in SEPARATE if re.search(pattern, question['text'], re.I)), '')


def build():
    questions = json.loads(WORK.read_text())
    lists = json.loads(LISTS.read_text())
    data = json.loads(TAGS.read_text())
    tags, needs = data['topics'], set(data['needsEarlier'])
    subjects = collections.defaultdict(list)
    for q in questions:
        subjects[q['cycle'], q['subject']].append(q)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.json'):
        old.unlink()
    catalogue, untagged = [], 0
    for (cycle, subject), members in sorted(subjects.items()):
        names, levels, rows = [], {}, []
        for q in sorted(members, key=lambda q: (-q['year'], q['paper'], int(re.match(r'Q(\d+)', q['key'])[1]))):
            topics, material = lists_for(q, lists), separate(q)
            levels.setdefault(q['level'], topics)
            for t in topics:
                if t not in names:
                    names.append(t)
            parts = []
            for index, p in enumerate(q['parts']):
                untagged += p['id'] not in tags
                part = dict(id=p['id'], label=p['label'], r=visible(p['regions']), s=visible(p['scheme']),
                            t=[names.index(t) for t in tags.get(p['id'], []) if t in names],
                            x=p['text'][:400])
                if p['audio']:
                    part['audio'] = 1
                if p['needs'] or p['id'] in needs or material or not p['scheme'] \
                        or leans_back(index, p):
                    part['needs'] = 1
                parts.append(part)
            # A question that is all listening cannot be answered without audio.
            if parts and all(p.get('audio') for p in parts):
                continue
            row = dict(id=q['id'], year=q['year'], level=q['level'], paper=q['paper'], scheme=q['scheme'],
                       title=q['title'], r=visible(q['regions']), s=visible(q['schemeRegions']), parts=parts,
                       x=(q['parts'][0]['context'] if q['parts'] else '')[:400])
            if q['section']:
                row['section'] = q['section']
            if q['marks']:
                row['marks'] = q['marks']
            if material:
                row['material'] = material
            if q['year'] >= NEW_COURSE_FROM.get(subject, 9999):
                row['course'] = 'new'
            rows.append(row)
        if not rows:
            continue
        slug = cycle + '-' + subject.replace(' ', '-')
        (OUT / (slug + '.json')).write_text(json.dumps(dict(topics=names, questions=rows), ensure_ascii=False,
                                                        separators=(',', ':')) + '\n')
        catalogue.append(dict(
            cycle=cycle, subject=subject, file=slug, count=len(rows), oldCourse=subject in NEW_COURSE_FROM,
            levels={level: topics for level, topics in sorted(levels.items())}))
    (OUT / 'catalogue.json').write_text(json.dumps(catalogue, ensure_ascii=False, separators=(',', ':')) + '\n')
    # Node needs the JSON attribute. In a browser Vite serves these as scripts,
    # and its dev server would reject them with it.
    loader = ['// Written by scripts/exam-crops/questions.py build. Do not edit.',
              "const json=typeof window==='undefined'?{with:{type:'json'}}:undefined;",
              'export const bankFiles:Record<string,()=>Promise<{default:unknown}>>={']
    loader += [f" '{c['file']}':()=>import('./{c['file']}.json',json)," for c in catalogue]
    (OUT / 'files.ts').write_text('\n'.join(loader + ['};']) + '\n')
    print(sum(c['count'] for c in catalogue), 'questions in', len(catalogue), 'subjects;', untagged, 'untagged parts')


def main(args):
    command, rest = args[0], args[1:]
    if command == 'extract':
        extract(Path(rest[0]).expanduser(), Path(rest[1]).expanduser())
    elif command == 'todo':
        todo(Path(rest[0]))
    elif command == 'tag':
        tag(Path(rest[0]), rest[1:])
    elif command == 'build':
        build()
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    sys.path.insert(0, str(HERE))
    main(sys.argv[1:])
