"""Second pass over the parts of a report.

The first pass cuts each part where the next label starts. That leaves the next
part's opening lines at the foot of a part, keeps pages that are not part of any
question, and drops data printed between parts. This pass moves those lines to
the parts that use them. It never changes keys, labels, flags or topics.
"""
import re
import fitz

MARKED = ('physics', 'chemistry', 'physics and chemistry')
BOXED = ('economics', 'mathematics', 'agricultural science')
LABEL = re.compile(r'^\s*(?:\d{1,2}\.\s*)?\((?:[a-z]|[ivx]+)\)')
MARKS = re.compile(r'\(\d{1,3}\)\s*$')
# Printed constants such as "speed of sound in air = 340 m s-1".
CONSTANT = re.compile(r'^(?:acceleration due to gravity|specific (?:latent )?heat|speed of|density of|'
                      r'mass of|radius of|charge on|Planck|Avogadro|molar)[^=]{0,70}=', re.I)
# Lines that may close a part and say nothing about the next one.
ASIDE = re.compile(r'^(?:answer (?:either )?\([a-z]\) or \([a-z]\)|this question continues|'
                   r'space for working|\(\d+ marks\)|\d{1,3}$)', re.I)
# Three or more ordinary words close together.
SENTENCE = re.compile(r'(?:\b[a-z]{2,}\b\W+(?:\S+\W+){0,2}?){2}\b[a-z]{2,}\b')
# Headings after which a paper holds no more question material.
CLOSING = re.compile(r'^(?:Acknowledge?ments?|ACKNOWLEDGE?MENTS?|Images|Do not hand this up\.?|Copyright notice|'
                     r'Additional (?:writing|answer) space.*|Additional graph paper\.?|'
                     r'There is no examination material.*)$')
BLANK = re.compile(r'^(?:blank page|leathanach b[aá]n)$', re.I)
INSTRUCTIONS = re.compile(r'^Treoracha d[’\']iarrth[óo]ir[íi]$', re.I)
STUDIED = re.compile(r'\b(?:you have studied|you studied)\b', re.I)
OWN_TEXT = re.compile(r'[^.]*\byou may not (?:use|choose)\b[^.]*\.?', re.I)
PRINTED = re.compile(r'\b(?:above|extract|passage|on pages?\b|this poem|this text|this story|printed|interview|'
                     r'pictures? below|images? below)', re.I)
PARTS = re.compile(r'\bparts?\s+\(([a-z])\)((?:\s*,?\s*(?:and\s+)?\([a-z]\))+)', re.I)
PREVIOUS = re.compile(r'\b(table|graph|diagram)\b[^.]{0,30}\bon the previous page\b', re.I)
OPTIONS = re.compile(r'\banswer (?:any\b|either\b|(?:two|three|four|five|six|seven|eight|nine|ten) of\b)', re.I)
NEXT_TABLE = re.compile(r'^Question\s+(?:Possible|Support|Answer|Marking|Max)', re.I)
NEXT_TEXT = re.compile(r'^(?:TEXT\s*\d\s*Q?\s*B|Text\s*\d\s*Q\s*B|Question \d+ \(?continued\)?|'
                       r'Answer (?:either )?\([a-z]\) or \([a-z]\))$')
PAGE_NUMBER = re.compile(r'^(?:\d{1,3}|(?:.*\s)?Page\s*\|?\s*\d+)$')


def rows_in(pages, region):
    page = pages[region['page']-1]
    x0, y0, x1, y1 = (v/100 for v in region['rect'])
    return [r for r in page.rows
            if y0*page.height-.1 <= r.y < y1*page.height-.1 and x0*page.width-1 <= r.x < x1*page.width]


def has_content(pages, region):
    page = pages[region['page']-1]
    y0, y1 = region['rect'][1]*page.height/100, region['rect'][3]*page.height/100
    if any(not PAGE_NUMBER.match(r.text) for r in rows_in(pages, region)):
        return True
    return any(g.width > 10 and g.height > 5 and g.height < page.height*.8
               and g.y0 < y1-4 and g.y1 > y0+4 for g in page.graphics)


def split(pages, region, y):
    """Cut a region at y (points). Either side is None if it holds nothing."""
    page = pages[region['page']-1]
    x0, y0, x1, y1 = region['rect']
    cut = round(max(y0, min(y1, y/page.height*100)), 6)
    head = {'page': region['page'], 'rect': [x0, y0, x1, cut]}
    tail = {'page': region['page'], 'rect': [x0, cut, x1, y1]}
    return tuple(part if part['rect'][3]-part['rect'][1] > .25 and has_content(pages, part) else None
                 for part in (head, tail))


def above(pages, region, row):
    """A cut just above a row, and above any box drawn around that row."""
    page = pages[region['page']-1]
    start = region['rect'][1]*page.height/100
    floor = max([r.bottom for r in rows_in(pages, region) if r.bottom <= row.y+1] + [start])
    tops = [g.y0 for g in page.graphics if g.y0 >= floor-1 and g.y0 <= row.y+1 and g.y1 >= row.y
            and g.height < page.height*.8]
    return max(floor, min([row.y] + tops)-2)


def clean(pages, regions):
    """Drop instruction pages, blank pages and the matter after the last question."""
    kept, moved = [], False
    for region in regions:
        page = pages[region['page']-1]
        if any(INSTRUCTIONS.match(r.text) for r in page.rows):
            moved = True
            continue
        closing = next((r for r in rows_in(pages, region) if CLOSING.match(r.text)), None)
        blank = next((r for r in rows_in(pages, region) if BLANK.match(r.text)), None)
        heading = closing or blank
        if not heading:
            kept.append(region)
            continue
        moved = True
        head, _ = split(pages, region, above(pages, region, heading))
        if head:
            kept.append(head)
        if closing:
            break
    return (kept or list(regions)) if moved else list(regions)


def answer_boxes(page):
    """Wide drawn areas with no printed text beyond a prompt such as "Workings:"."""
    merged = []
    for g in sorted(page.graphics, key=lambda g: (round(g.y0), g.x0)):
        if g.height < 12 or g.width < 20:
            continue
        if merged and abs(merged[-1].y0-g.y0) < 1 and abs(merged[-1].y1-g.y1) < 1 and g.x0 <= merged[-1].x1+2:
            merged[-1] = merged[-1] | g
        else:
            merged.append(fitz.Rect(g))
    out = []
    for g in merged:
        if g.width < page.width*.45 or g.height > page.height*.8:
            continue
        inside = [r.text for r in page.rows if g.y0-2 <= r.y < g.y1-2 and g.x0-2 <= r.x < g.x1]
        if all(t.endswith(':') or '=' in t or re.fullmatch(r'\d\.', t) for t in inside):
            out.append(g)
    return out


def boxed_text(page, row):
    return any(g.width >= page.width*.45 and 20 <= g.height < page.height*.8
               and g.y0 < row.y and g.y1 > row.bottom for g in page.graphics)


def preamble(pages, regions, subject):
    """Where the text for later parts starts: (region index, cut in points,
    its rows), or None when the part ends with its own question."""
    if subject not in MARKED+BOXED+('biology',):
        return None
    rows = [(i, r) for i, region in enumerate(regions) for r in rows_in(pages, region)]
    labelled = [j for j, (_, r) in enumerate(rows) if LABEL.match(r.text)]
    if not labelled:
        return None
    last = labelled[-1]
    index, label = rows[last]
    width = pages[regions[index]['page']-1].width
    left = next((box.x0 for box, text in label.segments if text.startswith('(')), label.x)

    def outdented(j):
        i, r = rows[j]
        page = pages[regions[i]['page']-1]
        return (r.x <= left+width*.012 and len(r.text) > 8 and not LABEL.match(r.text)
                and not boxed_text(page, r))

    marks = [j for j in range(last, len(rows)) if subject in MARKED and MARKS.search(rows[j][1].text)]
    if marks:
        start = marks[-1]+1 if marks[-1]+1 < len(rows) else None
    elif subject in BOXED:
        boxes = [answer_boxes(pages[region['page']-1]) for region in regions]

        def box_between(j):
            i, r = rows[j]
            lo = label.y if i == index else regions[i]['rect'][1]*pages[regions[i]['page']-1].height/100
            before = any(k < i for k in range(index, i)) and any(
                g.y0 >= (label.y if k == index else 0) for k in range(index, i) for g in boxes[k])
            return before or any(lo <= g.y0 and g.y1 <= r.y+2 for g in boxes[i])

        def box_after(j):
            i, r = rows[j]
            for k in range(i, len(regions)):
                page = pages[regions[k]['page']-1]
                lo = r.y if k == i else regions[k]['rect'][1]*page.height/100
                hi = regions[k]['rect'][3]*page.height/100
                if any(g.y0 >= lo-2 and g.y0 < hi-5 for g in boxes[k]):
                    return True
            return False

        start = next((j for j in range(last+1, len(rows))
                      if outdented(j) and box_between(j) and not box_after(j)), None)
    else:
        start = next((j for j in range(last+1, len(rows)) if outdented(j)), None)
    if start is None:
        return None
    while start < len(rows) and ASIDE.match(rows[start][1].text):
        start += 1
    block = [r for _, r in rows[start:]]
    if subject in MARKED and any(MARKS.search(r.text) for r in block):
        return None
    # Only running prose belongs to a later part. Answer prompts, numbered rows
    # and the labels of a drawing stay where they are.
    if not block:
        return None
    prose = any(SENTENCE.search(r.text) for r in block) and any(
        re.search(r'[.:?](?:\s|$)', r.text) or len(r.text.split()) >= 7 for r in block)
    if not (prose or CONSTANT.match(block[0].text)):
        return None
    if re.match(r'\d', block[0].text) or block[0].text.endswith(':') and not SENTENCE.search(block[0].text):
        return None
    i, row = rows[start]
    cut = above(pages, regions[i], row)
    if marks:
        # A picture beside the new text can start higher than its first line.
        floor = rows[marks[-1]][1].bottom
        if rows[marks[-1]][0] == i:
            page = pages[regions[i]['page']-1]
            tops = [g.y0 for g in page.graphics if floor <= g.y0 < cut and g.width > 20 and g.height > 20]
            cut = min([cut] + [t-2 for t in tops])
    return i, cut, block


def key_of(region):
    return region['page'], region['rect'][1], region['rect'][3]


def covers(outer, inner):
    a, b = outer['rect'], inner['rect']
    return (outer['page'] == inner['page'] and a[0] <= b[0] and a[1] <= b[1]+.001
            and a[2] >= b[2] and a[3] >= b[3]-.001)


def heading_cut(pages, regions, subject):
    """Drop the next question's heading from the foot of a scheme."""
    regions = list(regions)
    for i in range(len(regions)-1, -1, -1):
        rows = rows_in(pages, regions[i])
        first = None
        for row in reversed(rows):
            caps = (subject == 'english' and re.fullmatch(r'[^a-z]{6,}(?:\([ivx\d]+\))?', row.text)
                    and re.search(r'[A-Z]{4}', row.text))
            if NEXT_TABLE.match(row.text) or NEXT_TEXT.match(row.text) or caps:
                first = row
            elif not PAGE_NUMBER.match(row.text):
                break
        if first is None:
            if rows and all(PAGE_NUMBER.match(r.text) for r in rows) and not has_content(pages, regions[i]):
                continue
            break
        head, _ = split(pages, regions[i], above(pages, regions[i], first))
        rest = regions[:i] + ([head] if head else [])
        if not rest:
            return regions
        regions = rest
        if head:
            break
    return regions


def refine(pp, sp, scopes, subject, cycle):
    """Return {key: (question, context, scheme)} regions for every scope."""
    by_key = {s['key']: s for s in scopes}
    question = {k: clean(pp, s['questionRegions']) for k, s in by_key.items()}
    context = {k: clean(pp, s['contextRegions']) for k, s in by_key.items()}
    scheme = {k: heading_cut(sp, s['schemeRegions'], subject) if s['schemeRegions'] else []
              for k, s in by_key.items()}

    def root(k):
        while by_key[k]['parent']:
            k = by_key[k]['parent']
        return k

    def under(k, group):
        while k:
            if k == group:
                return True
            k = by_key[k]['parent']
        return False

    def text(regions):
        return ' '.join(r.text for region in regions for r in rows_in(pp, region))

    leaves = sorted((k for k, s in by_key.items() if not s['children'] and question[k]),
                    key=lambda k: key_of(question[k][0]))
    given, foot, replaced = {}, {}, {}
    for donor in leaves:
        found = preamble(pp, question[donor], subject)
        if not found:
            continue
        index, cut, block = found
        head, tail = split(pp, question[donor][index], cut)
        moved = ([tail] if tail else []) + question[donor][index+1:]
        kept = question[donor][:index] + ([head] if head else [])
        if not moved or not kept:
            continue
        top = by_key[root(donor)]
        first_child = top['children'][0] if top['children'] else None
        intro = text([r for r in question[root(donor)][:1]]) if not first_child else ' '.join(
            r.text for r in rows_in(pp, question[root(donor)][0])[:6])
        options = bool(OPTIONS.search(intro))
        family = [k for k in leaves if root(k) == root(donor)]
        later = family[family.index(donor)+1:]
        parent = by_key[donor]['parent']
        roman = bool(re.search(r'\([ivx]+\)', by_key[donor]['printedLabel'])) and parent and parent != root(donor)
        if CONSTANT.match(block[0].text):
            # A constant at the foot of a group belongs to every part in it.
            if parent and (roman or not options):
                for k in family:
                    if k != donor and under(k, parent):
                        foot.setdefault(k, []).extend(moved)
            continue
        named = PARTS.search(' '.join(r.text for r in block))
        if named:
            letters = {named[1].upper(), *(c.upper() for c in re.findall(r'\(([a-z])\)', named[2]))}
            takers = [k for k in later if k[len(root(k)):][:1] in letters]
        elif not later:
            takers = []
        elif parent != root(donor) and under(later[0], parent):
            # More of the same lettered part follows, so the text is its own.
            takers = [k for k in later if under(k, parent)]
        elif options:
            takers = []
        elif subject in MARKED or subject == 'mathematics' or parent == root(donor) and under(later[0], parent):
            takers = later
        else:
            next_letter = later[0][len(root(donor)):][:1]
            takers = [k for k in later if k[len(root(k)):][:1] == next_letter]
        if not takers:
            continue
        for region in question[donor][index:]:
            replaced[key_of(region)] = ([head] if head and region == question[donor][index] else []) + [
                m for m in moved if m['page'] == region['page']]
        question[donor] = kept
        for k in takers:
            given.setdefault(k, []).extend(moved)

    for k, s in by_key.items():
        ctx = [part for r in context[k] for part in replaced.get(key_of(r), [r])]
        for region in given.get(k, []):
            if not any(covers(r, region) for r in ctx+question[k]):
                ctx.append(region)
        referred = PREVIOUS.search(text(question[k]))
        if referred and s['parent'] and question[k]:
            page = question[k][0]['page']-1
            for other in leaves[:leaves.index(k)] if k in leaves else []:
                if (by_key[other]['parent'] == s['parent']
                        and re.search(rf'\b{referred[1]}\b', text(question[other]), re.I)):
                    ctx += [r for r in question[other] if r['page'] == page
                            and not any(covers(have, r) for have in ctx)]
        own = text(question[k])
        if (cycle == 'jc' and subject == 'english' and STUDIED.search(own)
                and not PRINTED.search(OWN_TEXT.sub(' ', own))):
            ctx = []
        if ctx != context[k]:
            ctx = sorted(ctx, key=key_of)
        context[k] = ctx
        for region in foot.get(k, []):
            if not any(covers(r, region) for r in ctx+question[k]):
                question[k] = question[k]+[region]

    return {k: (question[k], context[k], scheme[k]) for k in by_key}


def apply(folder, scopes, pp, sp, paper, scheme, dpi, subject, cycle):
    """Write the refined PDFs into a report folder and update its scopes."""
    from blind_pilot import digest, export_pdf, render_question_regions, scheme_text, text_for
    regions = refine(pp, sp, scopes, subject, cycle)
    changed = []
    for s in scopes:
        question, context, marking = regions[s['key']]
        if (question, context) != (s['questionRegions'], s['contextRegions']) and s['questionFile']:
            render, count, mapping = render_question_regions(context, question)
            layout = export_pdf(paper, render, folder/s['questionFile'], dpi, count)
            for part in layout:
                part['sourceRegionIndices'] = mapping[part['regionIndex']]
            s.update(questionRegions=question, contextRegions=context, questionRenderRegions=render,
                     questionLayout=layout, questionText=text_for(pp, question),
                     contextText=text_for(pp, context),
                     questionPdfSha256=digest((folder/s['questionFile']).read_bytes()))
            changed.append((s['key'], 'question'))
        if marking != s['schemeRegions'] and s['schemeFile']:
            layout = export_pdf(scheme, marking, folder/s['schemeFile'], dpi)
            s.update(schemeRegions=marking, schemeLayout=layout, schemeText=scheme_text(sp, marking),
                     schemePdfSha256=digest((folder/s['schemeFile']).read_bytes()))
            changed.append((s['key'], 'scheme'))
    return changed
