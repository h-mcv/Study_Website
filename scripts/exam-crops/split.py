"""Split a whole question into parts for the layouts the first pass leaves whole.

Junior Cycle papers letter their parts at the left margin with roman numerals
under them, and reprint the labels in the marking scheme, often as a table.
Leaving Certificate geography heads its long questions 2A, 2B, 2C. Anything that
does not follow those patterns in order, on both the paper and the scheme, is
left whole.
"""
import re

from refine import above, boxed_text, rows_in, split

SPLIT = {('jc', s) for s in ('mathematics', 'science', 'history', 'geography',
                             'business studies', 'french', 'irish')} | {('lc', 'geography')}
TOKEN = re.compile(r'^\s*(?:\(([a-z]|[ivx]{2,})\)|(?:&|and)(?=\s|\())\s*|^\s*,\s*(?=\()')
SECTION = re.compile(r'^\s*(\d{1,2})\s?([A-C])\.(?:\s|$)')
NUMBER = re.compile(r'^\s*(\d{1,2})\.(?:\s|$)')
ROMAN = ('i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii')
LETTERS = 'abcdefghijkl'
NOT_INTRO = re.compile(r'^(?:\d|page\b|space for|do not|answer\b|leathanach|junior cycle|scr[uú]d[uú])', re.I)


HEADING = re.compile(r'^(?:Q\.?\s?\d{1,2}\b.*(?:marks?|model solution|marking notes).*|\d{1,3})$', re.I)


def tokens(text):
    """The part labels that open a line, such as ['b', 'ii']."""
    found = []
    while match := TOKEN.match(text):
        if match[1]:
            found.append(match[1])
        text = text[match.end():]
    return found


def stream(pages, regions):
    """Printed rows in reading order, as (region index, row)."""
    return [(i, row) for i, region in enumerate(regions)
            for row in sorted(rows_in(pages, region), key=lambda r: r.y)]


def width(pages, regions, i):
    return pages[regions[i]['page'] - 1].width


def lettered(pages, regions, rows):
    """[(row number, letter or None, roman or None)] in order, or None."""
    starts = [(n, i, row, tokens(row.text)) for n, (i, row) in enumerate(rows)]
    starts = [s for s in starts if s[3]]
    lettering = [s for s in starts if s[3][0] == 'a']
    if lettering:
        margin = lettering[0][2].x
    elif starts and starts[0][3][0] == 'i':
        margin = starts[0][2].x
    else:
        return None
    marks, letter, roman = [], -1, -1
    for n, i, row, found in starts:
        w = width(pages, regions, i)
        for position, token in enumerate(found):
            outer = position == 0 and row.x <= margin + w * .02
            if lettering and outer and len(token) == 1 and letter + 1 < len(LETTERS) \
                    and token == LETTERS[letter + 1]:
                letter, roman = letter + 1, -1
                marks.append((n, token, None))
            elif token in ROMAN and roman + 1 < len(ROMAN) and token == ROMAN[roman + 1] \
                    and row.x <= margin + w * (.09 if lettering else .02):
                roman += 1
                if marks and marks[-1][0] == n and marks[-1][2] is None:
                    marks[-1] = (n, marks[-1][1], token)
                else:
                    marks.append((n, LETTERS[letter] if letter >= 0 else None, token))
            elif outer and len(token) == 1 and token in LETTERS:
                return None  # a second (a): several exercises under one number
    groups = [m for m in marks if m[1]]
    if len({m[1] for m in groups} if lettering else {m[2] for m in marks}) < 2:
        return None
    return marks


def headed(rows, pattern):
    """Sections or numbered short questions that run in order."""
    marks = []
    for n, (_, row) in enumerate(rows):
        match = pattern.match(row.text)
        if not match:
            continue
        number = int(match[1])
        name = match[2] if pattern is SECTION else str(number)
        if marks:
            last = marks[-1][1]
            follows = name == chr(ord(last) + 1) if pattern is SECTION else number == int(last) + 1
            if not follows:
                continue
        elif pattern is SECTION and name != 'A':
            continue
        marks.append((n, name, None))
    return marks if len(marks) > 1 else None


def paper_marks(pages, regions, subject, cycle, title):
    rows = stream(pages, regions)
    if (cycle, subject) == ('lc', 'geography'):
        if title.startswith('Questions'):
            return rows, headed(rows, NUMBER), 'numbered'
        return rows, headed(rows, SECTION), 'sectioned'
    return rows, lettered(pages, regions, rows), 'lettered'


def cut_at(pages, regions, rows, n):
    i, row = rows[n]
    return i, above(pages, regions[i], row)


def between(pages, regions, start, end):
    """The regions from one cut (region index, points) up to another."""
    out = []
    for i in range(start[0], len(regions) if end is None else end[0] + 1):
        region = regions[i]
        height = pages[region['page'] - 1].height
        x0, y0, x1, y1 = region['rect']
        if i == start[0]:
            y0 = max(y0, start[1] / height * 100)
        if end is not None and i == end[0]:
            y1 = min(y1, end[1] / height * 100)
        if y1 - y0 > .3:
            out.append({'page': region['page'], 'rect': [x0, round(y0, 6), x1, round(y1, 6)]})
    return out


def introductions(pages, regions, rows, marks):
    """Rows where wording for the parts still to come starts, at the margin."""
    labels = [n for n, _, _ in marks]
    margin = rows[labels[0]][1].x
    found = []
    for first, following in zip(labels, labels[1:]):
        for n in range(first + 1, following):
            i, row = rows[n]
            page = pages[regions[i]['page'] - 1]
            before_i, before = rows[n - 1]
            apart = before_i != i or row.y - before.bottom > 9
            if (row.x <= margin + page.width * .012 and apart and len(row.text) >= 4
                    and not NOT_INTRO.match(row.text) and not tokens(row.text)
                    and not boxed_text(page, row)):
                found.append(n)
                break
    return found


def scheme_marks(pages, regions, leaves, style):
    """The row of each leaf's label in the scheme, or of its letter alone.

    Returns [(letter, roman, row number)] or None when a letter is missing."""
    rows = stream(pages, regions)
    if style != 'lettered':
        pattern = SECTION if style == 'sectioned' else NUMBER
        found = {}
        for n, (_, row) in enumerate(rows):
            if match := pattern.match(row.text):
                found.setdefault(match[2] if pattern is SECTION else str(int(match[1])), n)
        if any(letter not in found for letter, _ in leaves):
            return rows, None
        order = [(letter, None, found[letter]) for letter, _ in leaves]
        return rows, order if order == sorted(order, key=lambda m: m[2]) else None

    labelled = [(n, i, row, tokens(row.text)) for n, (i, row) in enumerate(rows)]
    labelled = [s for s in labelled if s[3]]
    if not labelled:
        return rows, None
    # Centred labels wander, so the margin is where the first letter sits.
    first = next((row.x for _, _, row, found in labelled if leaves[0][0] in found), None)
    margin = min(row.x for _, _, row, _ in labelled) if first is None else first

    def find(token, start, stop, indent):
        for n, i, row, found in labelled:
            if start <= n < stop and token in found \
                    and row.x <= margin + width(pages, regions, i) * indent:
                return n
        return None

    letters = list(dict.fromkeys(letter for letter, _ in leaves))
    places, after = {}, 0
    for letter in letters:
        if letter is None:
            break
        place = find(letter, after, len(rows), .025)
        if place is None:
            # Some tables answer the parts out of order.
            place = find(letter, 0, len(rows), .025)
        if place is None:
            return rows, None
        places[letter], after = place, place + 1
    out = []
    for letter in letters:
        romans = [roman for l, roman in leaves if l == letter and roman]
        start = places.get(letter, 0)
        stop = min((p for p in places.values() if p > start), default=len(rows))
        matched, after = [], start
        for roman in romans:
            place = find(roman, after, stop, .09)
            if place is None:
                matched = []
                break
            matched.append((letter, roman, place))
            after = place + 1
        if matched:
            # The first numeral keeps whatever the scheme prints under the letter.
            if letter is not None:
                matched[0] = (letter, matched[0][1], start)
            out += matched
        elif letter is None:
            return rows, None
        else:
            out.append((letter, None, start))
    return rows, out


def ruled(page):
    """Horizontal lines, joining the pieces a table draws cell by cell."""
    lines = []
    for x0, y, x1 in sorted(page.dividers + [(g.x0, g.y0, g.x1) for g in page.graphics if g.height <= 3.5],
                            key=lambda d: (round(d[1]), d[0])):
        last = lines[-1] if lines else None
        if last and abs(last[1] - y) < 1 and x0 <= last[2] + 4:
            last[2] = max(last[2], x1)
        else:
            lines.append([x0, y, x1])
    return [line for line in lines if line[2] - line[0] > page.width * .35]


def rule_above(page, row, floor):
    """The table line that closes the row before this label, if there is one."""
    found = [y for x0, y, x1 in ruled(page) if floor < y <= row.y + 3 and x0 <= row.x + 3 and x1 >= row.x + 40]
    return max(found, default=None)


def scheme_cuts(pages, regions, rows, order):
    """A cut for each leaf. Leaves answered in one table row share a cut."""
    i, first = rows[order[0][2]]
    page = pages[regions[i]['page'] - 1]
    line = rule_above(page, first, 0)
    # A ruled line alone may be a page header; a table also has a left border.
    table = line is not None and first.y - line < 25 and any(
        first.x - 60 <= g.x0 <= first.x and g.y0 <= first.y + 3 and g.y1 >= first.y + 8 and g.height > 10
        for g in page.graphics)
    cuts, previous = [], None
    for _, _, n in order:
        i, row = rows[n]
        page = pages[regions[i]['page'] - 1]
        floor = 0
        if previous is not None and previous[0] == i:
            floor = previous[1] + 1
        line = rule_above(page, row, floor) if table else None
        if line is not None and row.y - line < page.height * .3:
            cut = (i, line - .5)
        elif table and cuts:
            cut = cuts[-1]
        else:
            cut = (i, above(pages, regions[i], row))
        cuts.append(cut)
        previous = (i, row.y)
    return cuts


def divide(pp, sp, question, scheme, subject, cycle, title):
    """Parts as dicts of {suffix, label, own, context, answer}, or a reason."""
    rows, marks, style = paper_marks(pp, question, subject, cycle, title)
    if not marks:
        return 'no run of labels on the paper'
    leaves = [(letter, roman) for _, letter, roman in marks
              if roman or not any(l == letter and r for _, l, r in marks)]
    answers, order = scheme_marks(sp, scheme, leaves, style)
    if not order:
        return 'labels not matched in the scheme'
    # Cuts follow the order of the scheme, which may not be the paper's.
    ranked = sorted(range(len(order)), key=lambda i: order[i][2])
    down = scheme_cuts(sp, scheme, answers, [order[i] for i in ranked])
    cuts = [down[ranked.index(i)] for i in range(len(order))]

    intros = introductions(pp, question, rows, marks) if style == 'lettered' else []
    stops = sorted({n for n, _, _ in marks} | set(intros))

    def piece(n, following=None):
        start = cut_at(pp, question, rows, n)
        if following is None:
            following = next((s for s in stops if s > n), None)
        end = cut_at(pp, question, rows, following) if following is not None else None
        return between(pp, question, start, end)

    # Lettered parts and numbered short questions share the question's opening.
    stem = between(pp, question, (0, 0), cut_at(pp, question, rows, marks[0][0]))
    out = []
    for position, (letter, roman, _) in enumerate(order):
        if roman:
            n = next(n for n, l, r in marks if l == letter and r == roman)
            own = piece(n)
        else:
            n = next(n for n, l, _ in marks if l == letter)
            following = next((m for m, l, _ in marks if l != letter and m > n), None)
            own = piece(n, next((s for s in intros if n < s and (following is None or s < following)),
                                following) if following is not None or intros else None)
        context = list(stem)
        # New wording replaces what introduced the parts before it.
        latest = max((intro for intro in intros if intro < n), default=None)
        if latest is not None:
            context += piece(latest)
        opening = next((m for m, l, _ in marks if l == letter), n)
        if roman and opening < n:
            first_roman = next(m for m, l, r in marks if l == letter and r)
            if opening < first_roman:
                context += piece(opening, first_roman)
        cut = cuts[position]
        later = next((c for c in down[ranked.index(position) + 1:] if c != cut), None)
        answer = between(sp, scheme, cut, later)
        # A table's repeated heading at the top of the next page answers nothing.
        while len(answer) > 1 and all(HEADING.match(r.text) for r in rows_in(sp, answer[-1])):
            answer.pop()
        if not own or not answer:
            return 'an empty part'
        suffix = (letter or '').upper() + (roman or '').upper() if style == 'lettered' else \
            (letter if style == 'sectioned' else 'N' + letter)
        label = ''.join(f'({t})' for t in (letter, roman) if t) if style == 'lettered' else \
            (letter if style == 'sectioned' else letter + '.')
        out.append(dict(suffix=suffix, label=label, own=own, context=context, answer=answer,
                        shared=cuts.count(cut) > 1))
    return out


def plain(text):
    return re.sub(r'[\W_]+', '', text).lower()


def before_next_intro(sp, answer, introduced):
    """Cut a part's scheme where it starts reprinting what opens the next part."""
    head = plain(introduced)[:30]
    if len(head) < 30:
        return answer
    rows = stream(sp, answer)
    for n, (i, row) in enumerate(rows):
        joined = plain(' '.join(r.text for _, r in rows[n:n + 3]))
        if n and joined.startswith(head) and len(plain(row.text)) >= 8:
            region = answer[i]
            kept, _ = split(sp, region, above(sp, region, row))
            return answer[:i] + ([kept] if kept else []) or answer
    return answer
