"""Show each picture on a paper whole or not at all.

Parts are cut in strips across the page, so a picture standing beside two parts
is sliced by the cut. Here a picture that belongs to a crop is shown whole and
once, and a neighbour's picture that spills into it is cut out of the strip
without losing any words.

Positions are percentages of the page. Boxes are (x0, y0, x1, y1) and regions
are [page, x0, y0, x1, y1]."""
import re

PICTURED = re.compile(r'\b(?:diagram|picture|image|photo(?:graph)?|figure|graph|map|drawing|shown|right)s?\b', re.I)
NEAR = 4    # A picture may start this far above the words it stands beside.


def union(a, b):
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def cluster(boxes, across, down):
    """Join boxes closer than the given gaps."""
    found = []
    for box, weight in boxes:
        while True:
            other = next((o for o in found if box[0] - o[0][2] < across and o[0][0] - box[2] < across
                          and box[1] - o[0][3] < down and o[0][1] - box[3] < down), None)
            if other is None:
                break
            found.remove(other)
            box, weight = union(box, other[0]), weight + other[1]
        found.append((box, weight))
    return found


def clear_of(box, others):
    """Pull a picture's blank left margin back off the words and boxes beside it."""
    edge = box[0]
    for x0, y0, x1, y1 in others:
        if x0 < box[0] - 1 and box[0] < x1 < box[0] + (box[2] - box[0]) / 2 \
                and min(y1, box[3]) - max(y0, box[1]) > .5:
            edge = max(edge, x1 + .5)
    return (edge, *box[1:])


def survey(page):
    """The pictures, words and ruled marks on a page."""
    if page.rotation:
        return {'pictures': [], 'lines': [], 'marks': []}
    w, h = page.rect.width, page.rect.height

    def percent(box):
        return (box[0] / w * 100, box[1] / h * 100, box[2] / w * 100, box[3] / h * 100)

    lines = [(percent(line['bbox']), ''.join(s['text'] for s in line['spans']).strip())
             for block in page.get_text('dict')['blocks'] for line in block.get('lines', [])]
    lines = [(box, text) for box, text in lines if text]
    marks = []
    for drawing in page.get_drawings():
        box = percent(drawing['rect'])
        white = drawing['type'] == 'f' and drawing.get('fill') == (1.0, 1.0, 1.0)
        if not white and box[3] - box[1] <= 90:
            marks.append(box)
    # Only image pictures: a drawing made of lines cannot be told from a table or
    # answer box reliably enough to move it. Pictures side by side are one.
    images = [(percent(image['bbox']), 1) for image in page.get_image_info()]
    pictures = [box for box, _ in cluster(images, 8, .3)
                if box[2] - box[0] < 60 and 2 < box[3] - box[1] < 60]
    # Short labels printed around a picture are part of it.
    grown = []
    for box in pictures:
        for line, text in lines:
            if len(text) <= 20 and line[0] >= box[0] - 10 and line[2] <= box[2] + 10 \
                    and line[1] >= box[1] - .7 and line[3] <= box[3] + .7:
                box = union(box, line)
        grown.append(clear_of(box, [line for line, _ in lines] + marks))
    grown = [box for box, _ in cluster([(box, 1) for box in grown], 0, 0)]
    return {'pictures': grown, 'lines': lines, 'marks': marks}


def within(inner, outer, slack=.6):
    return inner[0] >= outer[0] - slack and inner[1] >= outer[1] - slack \
        and inner[2] <= outer[2] + slack and inner[3] <= outer[3] + slack


def overlaps(region, box):
    """The heights a region and a picture have in common, if any."""
    top, bottom = max(region[2], box[1]), min(region[4], box[3])
    return (top, bottom) if region[1] < box[2] - 1 and region[3] > box[0] + 1 and bottom - top > .3 else None


def shown(spans):
    """Total height covered, and how much of it is covered twice."""
    covered, total, reached = 0, 0, 0
    for top, bottom in sorted(spans):
        total += bottom - top
        covered += max(0, bottom - max(top, reached))
        reached = max(reached, bottom)
    return covered, total - covered


def holds(region, lines, marks):
    """Whether a piece of a strip has anything in it worth showing."""
    number, x0, y0, x1, y1 = region
    if y1 - y0 <= .3:
        return False
    if any(l[0] < x1 and l[2] > x0 and y0 < (l[1] + l[3]) / 2 < y1 for l in lines):
        return True
    # Answer boxes count; a stray rule or underline does not.
    return any(m[0] < x1 and m[2] > x0 and m[3] - m[1] > 1 and min(y1, m[3]) - max(y0, m[1]) > 1 for m in marks)


def without(region, box, lines, marks):
    """The region with the picture cut out of it, or None if words are in the way."""
    number, x0, y0, x1, y1 = region
    top, bottom = overlaps(region, box)
    inside = [l for l in lines if l[0] < x1 and l[2] > x0 and not within(l, box)]
    beside = [l for l in inside if top < (l[1] + l[3]) / 2 < bottom]
    if not beside:
        # Nothing but the picture at these heights, so leave them out.
        for l in inside:
            if l[1] < top < l[3]:
                top = l[3]
            if l[1] < bottom < l[3]:
                bottom = l[1]
        return [r for r in ([number, x0, y0, x1, top], [number, x0, bottom, x1, y1]) if holds(r, lines, marks)]
    edge = box[0] - .4
    if any(l[2] > box[0] + .5 for l in beside):
        return None
    ink = [m for m in marks if not within(m, box) and m[1] < y1 and m[3] > y0]
    if edge - x0 < 20 or any(m[0] < edge and m[2] > box[0] + 1 and m[1] < bottom and m[3] > top for m in ink):
        return None
    words = [l for l in inside if l[3] > y0 and l[1] < y1]
    if all(l[2] <= box[0] + .5 for l in words) and all(m[2] <= box[0] + 1 for m in ink if m[0] < x1):
        return [[number, x0, y0, edge, y1]]
    # Narrow only the rows beside the picture, moving each cut to a gap between lines.
    for l in words:
        if l[1] < top < l[3]:
            top = l[1] if l[2] <= box[0] + .5 else l[3]
        if l[1] < bottom < l[3]:
            bottom = l[3] if l[2] <= box[0] + .5 else l[1]
    return [r for r in ([number, x0, y0, x1, top], [number, x0, top, edge, bottom], [number, x0, bottom, x1, y1])
            if holds(r, lines, marks)]


def extended(regions, mine, box, lines):
    """Stretch the crop's own strips over the rest of a picture, if only it is there."""
    regions = [list(r) for r in regions]
    gaps, reached = [], box[1]
    for top, bottom in sorted(overlaps(regions[i], box) for i in mine):
        if top - reached > .3:
            gaps.append((reached, top))
        reached = max(reached, bottom)
    if box[3] - reached > .3:
        gaps.append((reached, box[3]))
    for top, bottom in gaps:
        if any(top < (l[1] + l[3]) / 2 < bottom and not within(l, box) for l in lines):
            return None
        for i in mine:
            if abs(regions[i][4] - top) < .3 and regions[i][3] == 100:
                regions[i][4] = bottom
                break
            if abs(regions[i][2] - bottom) < .3 and regions[i][3] == 100:
                regions[i][2] = top
                break
        else:
            return None
    return regions


def introduced(regions, box, lines):
    """The lead-in strip that points to a picture printed just under it."""
    for i, (number, x0, y0, x1, y1) in enumerate(regions[:-1]):
        if x0 == 0 and y1 - 1.5 < box[1] <= y1 + NEAR \
                and PICTURED.search(' '.join(text for l, text in lines if y0 < (l[1] + l[3]) / 2 < y1)):
            return i
    return None


def frame(pages, regions, wording):
    """Regions for one crop with every picture shown whole or left out.

    `pages` maps a page number to its survey."""
    regions = [list(r) for r in regions]
    for number in sorted({r[0] for r in regions}):
        page = pages[number]
        lines, marks = [line for line, _ in page['lines']], page['marks']
        for box in page['pictures']:
            here = [i for i, r in enumerate(regions) if r[0] == number]
            mine = [i for i in here if overlaps(regions[i], box)]
            under = introduced([regions[i] for i in here], box, page['lines'])
            if not mine and under is None:
                continue
            height = box[3] - box[1]
            covered, twice = shown([overlaps(regions[i], box) for i in mine])
            if covered >= height * .96 and twice <= height * .1:
                continue
            # A piece set in from the left is a picture already placed on its own.
            insets = [i for i in mine if regions[i][1] > 0]
            placed = shown([overlaps(regions[i], box) for i in insets])[0] >= height * .6
            # A picture belongs to the words it starts beside, or that point to it.
            keep = placed or under is not None or covered >= height * .6 \
                or (covered >= height * .3 and PICTURED.search(wording)) \
                or any(regions[i][2] - NEAR <= box[1] <= regions[i][4] - 1.5 for i in mine)
            if keep and mine and not insets and twice <= height * .1:
                stretched = extended(regions, mine, box, lines)
                if stretched is not None:
                    regions = stretched
                    continue
            out, counts, stuck = [], [], False
            for i, region in enumerate(regions):
                pieces = None
                if i in mine and i not in insets:
                    pieces = without(region, box, lines, marks)
                    stuck = stuck or pieces is None
                pieces = [region] if pieces is None else pieces
                counts.append(len(pieces))
                out.extend(pieces)
            if keep and not placed and (not stuck or covered < height * .6):
                # It follows the last lead-in it stands beside, else sits by the part.
                lead = [i for i in mine if i < len(regions) - 1]
                if under is not None:
                    lead = [here[under]]
                after = max(lead) if lead else (len(regions) - 2 if regions[-1][2] > box[1] else len(regions) - 1)
                out.insert(sum(counts[:after + 1]), [number, *box])
            regions = out
    return [[r[0], *(round(v, 2) for v in r[1:])] for r in regions]
