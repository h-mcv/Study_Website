"""Conservative whole-question layouts for English-language SEC papers."""
import re
import fitz
import language_layouts

SUBJECTS = ('history', 'computer science', 'english', 'accounting', 'geography', 'home economics', 'physics', 'chemistry', 'biology', 'economics', 'engineering', 'construction studies', 'agricultural science',
            'applied mathematics', 'business', 'physics and chemistry')
TOPICS = {
    'engineering': {'Materials':r'\b(?:alloys?|steel|metals?|ceramics?|polymers?)\b',
                    'Manufacturing':r'\b(?:welding|casting|machining|milling|lathe|forging)\b',
                    'Electronics':r'\b(?:circuits?|sensors?|microcontrollers?)\b'},
    'construction studies': {'Building fabric':r'\b(?:walls?|roof|floors?|foundation|timber)\b',
                             'Energy efficiency':r'\b(?:insulation|thermal|heat loss|u-value)\b'},
    'agricultural science': {'Livestock':r'\b(?:cattle|cows?|sheep|calves|livestock|pigs?)\b',
                             'Soil science':r'\b(?:soil|pH|clay|humus)\b',
                             'Crop production':r'\b(?:crops?|barley|wheat|silage|fertilisers?)\b'},
    'physics': {'Mechanics':r'\b(force|momentum|velocity|acceleration|gravity)\b',
                'Electricity':r'\b(current|circuit|resistance|voltage)\b',
                'Optics':r'\b(lens|focal|refraction|diffraction)\b',
                'Waves':r'\b(wavelength|frequency|sound)\b',
                'Thermal physics':r'\b(heat|temperature|thermometer)\b'},
    'chemistry': {'Acids and bases':r'\b(pH|acid|alkali|titration)\b',
                  'Organic chemistry':r'\b(organic|alcohol|hydrocarbon|alkane|ethanol)\b',
                  'Atomic structure':r'\b(atom|electron|orbital|isotope)s?\b',
                  'Equilibrium':r'\bequilibrium\b'},
    'biology': {'Genetics':r'\b(gene|allele|chromosome|DNA|genetic)s?\b',
                'Ecology':r'\b(ecosystem|habitat|ecology|food chain|population)s?\b',
                'Cell biology':r'\b(cell|mitosis|meiosis|organelle)s?\b',
                'Enzymes':r'\b(enzyme|catalase|substrate)s?\b'},
    'economics': {'Markets':r'\b(supply|demand|equilibrium|elasticity|monopoly)\b',
                  'Public finance':r'\b(tax|taxation|government spending|national debt)\b',
                  'Macroeconomics':r'\b(GDP|GNP|inflation|unemployment|economic growth)\b',
                  'International trade':r'\b(imports|exports|exchange rate|trade)\b'},
}


def cover_subject(page):
    language=language_layouts.language_cover(page)
    if language:
        return language
    for row in page.rows:
        if re.fullmatch(r'Home Economics\s*[–-]\s*Scientific and Social',row.first,re.I):
            return 'home economics'
        if re.fullmatch(r'English\s*[–-]\s*(Higher|Ordinary) Level\s*[–-]\s*Paper 1',row.first,re.I):
            return 'english'
    if 'Junior Cycle' in page.text:
        for name in JUNIOR_COUNTS:
            if any(row.first.casefold()==name for row in page.rows):
                return name
    # Only use the cover. Do not infer identity from question vocabulary.
    if any(re.match(r'^Engineering\s*[–-]',r.first,re.I) for r in page.rows):
        return 'engineering'
    for name in (*SUBJECTS, 'mathematics'):
        if any(re.fullmatch(rf'{name}(?:\s*[–—-]?\s*(?:higher|ordinary) level)?', row.first, re.I)
               for row in page.rows):
            return name
    return None


def number(row, page, subject, scheme):
    x = row.x / page.width
    if subject in ('accounting','home economics','geography'):
        if scheme and subject=='accounting':
            match = re.match(r'^Q(?:uestion)?\s*(\d{1,2})(?:[AB])?\b',row.first) if x<.18 and row.y<page.height*.16 else None
        else:
            match = re.match(r'^(\d{1,2})\.(?!\d)',row.first) if x<(.16 if subject=='accounting' else .12) else None
    elif subject == 'applied mathematics':
        if scheme:
            match=re.match(r'^(\d{1,2})\s*\([a-z]+\)',row.text) if x<.14 else None
        else:
            match=re.match(r'^Question\s+(\d{1,2})\b',row.text.replace('Ɵ','ti'),re.I)
    elif subject == 'business':
        match=re.match(r'^(\d{1,2})\.(?!\d)',row.first) if x<(.14 if scheme else .12) else None
        if scheme and .085<x<.15:
            match=match or re.match(r'^(\d{1,2})(?:\s|$)',row.first)
    elif subject=='physics and chemistry':
        match=re.match(r'^(\d{1,2})\.(?!\d)', row.first) if x < .11 else None
    elif subject=='chemistry' and not scheme and x<.105:
        match=re.fullmatch(r'(\d{1,2})\.',row.first)
        if row is page.rows[0] and x<.075 and row.y<page.height*.14 and len(row.segments)>1:
            match=match or re.fullmatch(r'(\d{1,2})',row.first)
        if not match and x<.075:
            match=re.match(r'^(\d{1,2})\.(?!\d)',row.first)
    elif subject=='chemistry' and scheme and row is page.rows[0] and x<.105 and re.match(r'^\d+\. +\(a\)',row.text):
        match=re.fullmatch(r'(\d{1,2})\.',row.first)
    elif subject=='chemistry' and scheme and re.match(r'^QUESTION\s',row.first,re.I):
        match=re.fullmatch(r'QUESTION\s+(\d{1,2})',row.first,re.I)
    elif subject in ('physics','chemistry'):
        # Examiner instructions also have numbered paragraphs, further inset.
        match = re.match(r'^(\d{1,2})\.(?!\d)', row.first) if x < .075 else None
    elif subject == 'agricultural science' and scheme:
        match=re.match(r'^Q(\d{1,2})\b',row.first,re.I)
    elif subject=='biology' and not scheme and row is page.rows[0] and x<.12 and row.y<page.height*.14 and re.match(r'^\d+ +\(a\)',row.text):
        match=re.fullmatch(r'(\d{1,2})\.?',row.first)
    elif subject in ('biology','construction studies') and not scheme:
        match = re.fullmatch(r'(\d{1,2})\.',row.first) if x < .14 else None
    else:
        first=row.first.replace('Ɵ','ti') if subject=='engineering' else row.first
        heading=re.sub(r'^(Question\s+\d)\s+(\d)\b',r'\1\2',first,flags=re.I)
        match = re.match(r'^Question\s+(\d{1,2})\b',heading,re.I)
        if subject == 'economics' and scheme and x < .09:
            # Dotted numbers can start a second answer mid-page.
            match = match or re.fullmatch(r'([1-9]|10)\.',row.first)
            # Some answer tables begin halfway through a page. Require
            # substantive prose beside the number, not a lone mark value.
            if row.y < page.height*.2 or (x<.075 and len(row.segments)>1 and
                    re.match(r'^\d{1,2} [A-Z][a-z]+',row.text) and len(row.text)>30):
                match = match or re.fullmatch(r'([1-9]|10)',row.first)
                # A centred heading can share a row with the answer column.
                match = match or re.fullmatch(r'\(a\) Question (1[1-9])',row.text,re.I)
    return int(match[1]) if match else None


def whole_questions(pages, subject, scheme, node_type, section_c=False):
    """Stop at a section boundary, never bridge a missing root or an appendix."""
    nodes, order, issues = {}, [], []
    end = None
    offset = 10 if section_c else 0
    active = not (scheme and (section_c or subject in ('business','physics and chemistry')))
    for pi, page in enumerate(pages):
        if not pi or not page.rows:
            continue
        lead = page.text[:140]
        if order and scheme and subject=='economics' and any(
                re.fullmatch(r'Higher Level Economics Student Research (?:Project|Study)(?: \d{4})?',r.text,re.I)
                for r in page.rows):
            break
        if order and scheme and (
                subject=='home economics' and re.match(r'Section B\b',lead,re.I) or
                subject=='accounting' and re.match(r'Annotation|^\d+$',lead,re.I)):
            break
        if subject=='engineering':
            if scheme and re.match(r'^100 Marks\b',lead,re.I):
                break
            if scheme and not order and not re.search(r'Question 1\s+\(\d+ marks',page.text.replace('Ɵ','ti'),re.I):
                continue
            if not scheme and order and re.match(r'Leaving Certificate',lead,re.I):
                break
        if subject=='construction studies' and scheme and order and re.search(
            r'Question 1\b.*?performance criteria',page.text,re.I|re.S
        ):
            break
        if subject=='agricultural science' and order and (lead.strip().isdigit() or
                re.match(r'Additional writing space',lead,re.I)):
            continue
        if subject=='business' and order and re.match(r'(?:(?:Support Notes|Answerbook for)\s+)?Section 2\b',lead,re.I):
            break
        if subject=='applied mathematics' and order and re.match(r'(?:Page for extra work|Marking Scheme\b)',lead,re.I):
            break
        if not active:
            if subject=='business':
                active=bool(re.search(r'Section 1\b',lead,re.I) and re.search(r'Support Notes',lead,re.I))
            elif subject=='physics and chemistry':
                active=bool(re.match(r'1\.\s*(?:Answer|Any (?:ten|eleven|twelve) parts|\(a\))',lead,re.I))
            else:
                active=bool(re.match(r'Section C\b',lead,re.I))
        if not active:continue
        if order and (re.search(r'^(?:Optional additional|Optional extra|Answerbook|Acknowledgements|Blank page|Do not hand|There is no examination|Higher Level Economics Student Research)',lead,re.I)
                      or subject=='biology' and scheme and re.match(r'Section C\b',lead,re.I)):
            break
        for row in page.rows:
            n = number(row,page,subject,scheme)
            if not n:
                continue
            if n == offset+len(order) and scheme:
                continue
            if n != offset+len(order)+1:
                if order and n>offset+len(order)+1 and row.y < page.height*.20:
                    raise ValueError(f'Numbering gap before Q{n} on page {pi+1}')
                continue
            key=f'Q{n}'
            top=max(0,row.y-4)
            if not scheme and subject=='physics':
                # Include the top label of a right-hand apparatus diagram.
                for g in page.graphics:
                    if (g.x0>page.width*.5 and g.width>40 and g.height>12
                            and top-20<g.y0<top<g.y1 and
                            not any(r.x<page.width*.5 and r.bottom>g.y0-2 and r.y<row.y
                                    for r in page.rows)):
                        top=g.y0-2
            if not scheme and row.y<page.height*.12:
                # A plan or photograph may start slightly above its question number.
                top=min([top]+[max(0,g.y0-2) for g in page.graphics
                               if g.width>40 and g.height>30 and top-16<g.y0<top])
            if scheme and subject=='business':
                # The number's font box can start just above the table rule.
                rules=[y for y in page.rules if row.y-4<=y<=row.y+1]
                if rules:
                    top=min(rules)
            if (scheme and subject=='agricultural science') or (not scheme and subject=='geography'):
                previous=max((r.bottom for r in page.rows if r.y<row.y),default=0)
                if 0<row.y-previous<6:
                    top=(previous+row.y)/2
            if subject=='business' and not scheme and order:
                # A logo can begin above its question number even mid-page.
                for g in page.graphics:
                    if g.x0>page.width*.65 and g.width>40 and g.height>30 and top-16<g.y0<top<g.y1:
                        if not any(r.bottom>g.y0-2 and r.y<row.y for r in page.rows):
                            top=g.y0-2
                for prior in page.rows:
                    if not 25<row.y-prior.y<95:
                        continue
                    term=re.match(r"^([A-Za-z]+) is an? ",prior.text)
                    if term and re.search(r'\b'+term[1]+r'\b',row.text,re.I):
                        top=min(top,prior.y-5)
            start=(pi,top)
            if order:
                nodes[order[-1]].end = end if end and end[0]!=pi else start
            nodes[key]=node_type(key,None,start,label=row.text)
            order.append(key)
            end=(pi,page.bottom)
        if order:
            end=(pi,page.bottom)
    if order:
        nodes[order[-1]].end=end
        expected={'accounting':9,'home economics':14,'geography':12,'business':12,'applied mathematics':10,'physics and chemistry':12}.get(subject)
        if expected and len(order)!=expected:
            raise ValueError(f'Unsupported {subject} layout: found {len(order)} roots, expected {expected}')
    else:
        issues.append('no-supported-question-sequence')
    return nodes,order,issues,order,end


ROMANS = 'i ii iii iv v vi vii viii ix x xi xii xiii xiv xv'.split()
ALPHAS = list('abcdefghijklmnop')
LABEL = re.compile(r'^(?:(?:(?:Question\s+|Q))?\d{1,2}\.?\s*)?((?:\([a-z]{1,4}\)\s*)+)')


def sequence_rows(node, pages, family=None, alternatives=None):
    """Select only one numbering level. A child may start on its parent's line."""
    found=[]
    choice=False
    for pi in range(node.start[0],node.end[0]+1):
        pg=pages[pi]
        for row in pg.rows:
            if not node.start <= (pi,row.y) < node.end:
                continue
            if alternatives is not None and found and row.text.strip().upper()=='OR':
                alternatives.add(found[-1][0])
                choice=True
                continue
            if row.x > .23*pg.width:
                continue
            match=LABEL.match(row.text)
            if not match:
                continue
            parts=re.findall(r'\(([a-z]+)\)',match[1])
            if node.parent and parts[0]==node.label.strip('()') and pi==node.start[0] and (row.y-node.start[1]<15 or row is pg.rows[0]):
                parts=parts[1:]
            if not parts:
                continue
            token=parts[0]
            if family is None:
                if token not in ('a','i'):
                    return [],None
                family=ALPHAS if token=='a' else ROMANS
            if token not in family:
                continue
            # (i) after (h) may be a letter. Other Roman children have
            # their own level, selected on a later pass through the parent.
            if family is ALPHAS:
                if token=='i' and len(found)!=8:
                    continue
                # A deeper column of (a)/(b) under a Roman instruction does
                # not advance the outer alphabet. Inline root numbers have
                # a separate column, so compare against the next clear label.
                if (found and row.x>found[0][1].x+20 and (token=='i' or token in [t for t,_ in found] or len(found)==1 and found[0][1].x<40)
                        and not re.match(r'^(?:Q(?:uestion )?)?\d+',found[0][1].text)):
                    continue
                # A and B are full alternatives inside the same marking unit.
                # Preserve both in one cell, never select one as the answer.
                if found and token==found[-1][0]:
                    before=LABEL.sub('',found[-1][1].text).strip()
                    after=LABEL.sub('',row.text).strip()
                    if re.match(r'A\s+',before) and re.match(r'B\s+',after):
                        continue
            if choice and token==found[-1][0]:
                choice=False
                continue
            choice=False
            found.append((token,row))
    if family is None or len(found)<2 or [t for t,_ in found]!=family[:len(found)]:
        return [],family
    return found,family


def part_rows(node, pages):
    rows,family=sequence_rows(node,pages)
    return rows if family is ALPHAS else []


def side_figure(node, pages, rows, doc):
    """A right-hand figure spanning labels needs a verified clear vertical gutter."""
    if not rows or node.start[0]!=node.end[0]:
        return None
    pi=node.start[0]
    pg=pages[pi]
    for g in pg.graphics:
        if not (g.x0>pg.width*.48 and g.width>65 and g.height>70
                and node.start[1]-8<=g.y0 and g.y1<=node.end[1]
                and (sum(g.y0<r.y<g.y1 for _,r in rows)>=2 or g.y0<rows[0][1].y<g.y1)):
            continue
        top=max(0,min(node.start[1],g.y0-3))
        # A full-width lead-in may precede a right-hand drawing. Preserve
        # that band before switching to columns at a verified clear gap.
        if g.y0>node.start[1]+15:
            upper=max((r.bottom for r in pg.rows if r.y<g.y0 and
                       any(b.x0<g.x0-5<b.x1 for b,_ in r.segments)),default=0)
            if upper>node.start[1]:
                if upper+2>=g.y0:
                    continue
                top=(upper+g.y0)/2
                if any(r.y<top<r.bottom for r in pg.rows) or any(
                        other.y0<top<other.y1 and other.width>10 for other in pg.graphics):
                    continue
        bottom=min(pg.bottom,g.y1+4)
        # Stop in the gap before full-width prose resumes.
        for r in pg.rows:
            if g.y1+1<r.y<=bottom+1 and any(b.x0<g.x0-5<b.x1 for b,_ in r.segments):
                bottom=(g.y1+r.y)/2
        # Figure captions can extend below the raster, even on a second line.
        for r in pg.rows:
            for b,_ in r.segments:
                if b.x0>=g.x0-5 and top<b.y0<=bottom and b.y1>bottom-3:
                    bottom=min(pg.bottom,b.y1+3)
        if bottom>g.y1+34:
            continue
        for rect in pg.graphics:
            if rect.x1<g.x0 and rect.y0<bottom<rect.y1 and rect.width>100:
                bottom=rect.y1+1
        # A change from a narrow column to full width must not bisect
        # a prompt on the left. Extend to the end of the intersected line,
        # then recheck the gutter and right-hand labels below.
        for r in pg.rows:
            for b,_ in r.segments:
                if b.x1<=g.x0-5 and b.y0<bottom<b.y1:
                    bottom=b.y1+1
        if bottom>pg.bottom or bottom>node.end[1]:
            continue
        # Keep all text, ticks and labels on their own side of the gutter.
        split=g.x0-5
        if any(other.x0<split<other.x1 and other.y0<bottom and other.y1>top
               and other.height>5 for other in pg.graphics):
            continue
        if any(b.x0<split<b.x1 for r in pg.rows for b,_ in r.segments
               if b.y1>top and b.y0<bottom):
            continue
        if bottom-top>2000:
            continue
        gutter=fitz.Rect(split-1,top,split+1,bottom)
        if min(doc[pi].get_pixmap(clip=gutter,dpi=144,colorspace=fitz.csGRAY,
                                  annots=False).samples,default=0)<230:
            continue
        if any(b.x0>=split and b.y0<bottom<b.y1 for r in pg.rows for b,_ in r.segments):
            continue
        return {'page':pi+1,'rect':[100*split/pg.width,100*top/pg.height,100,100*bottom/pg.height]}
    return None

def clear_boundary(doc, pg, row, proposed, right=None):
    """Find a blank horizontal strip near the label, before visible label ink."""
    if proposed<=0:
        return 0
    crossing=[g for g in pg.graphics if (right is None or g.x0<right)
              and g.width>12 and g.height>14 and g.y0+3<proposed<g.y1-3]
    # Side illustrations remain indivisible. A full-width page background
    # or short answer highlight still needs a clear rendered separator.
    if any(g.height>28 and g.width<pg.width*.96 for g in crossing):
        return None
    if not crossing and not any(r.y+1<proposed<r.bottom-1 for r in pg.rows):
        return proposed
    # Font metrics overlap even where the printed lines are separated.
    # Check actual ink at three samples/point. Drop the split if no gap exists.
    scale=3
    clip=fitz.Rect(0,max(0,proposed-10),right or pg.width,row.y+4)
    if clip.width>2000 or clip.height>50:
        return None
    pix=doc[row.page].get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip,
                                 colorspace=fitz.csGRAY,alpha=False,annots=False)
    data=pix.samples
    blank=[]
    for i in range(pix.height):
        line=data[i*pix.stride:(i+1)*pix.stride]
        blank.append(min(line,default=0)>220)
    options=[(pix.y+i+.5)/scale for i in range(2,len(blank)-2)
             if all(blank[i-2:i+3]) and (pix.y+i+.5)/scale<=row.y+2]
    return min(options,key=lambda y:abs(y-proposed),default=None)


def part_spans(node, pages, rows, scheme, doc, figure=None, allow_lead=False):
    starts=[]
    for _,row in rows:
        pg=pages[row.page]
        y=row.y-3
        if scheme:
            borders=[v for v in pg.rules if row.y-10<=v<=row.y+1]
            if borders:
                y=max(borders)-.4
        # Prefer the whitespace between font boxes to a fixed offset
        # inside the previous line. Keep table rules as explicit boundaries.
        if scheme and not borders:
            previous=max((r.bottom for r in pg.rows if r.y<row.y),default=0)
            if 0<row.y-previous<6:
                y=(previous+row.y)/2
        if row is pg.rows[0] and row.y<pg.height*.16:
            y=0
        right=None
        if figure and figure['rect'][1]<=100*y/pg.height<figure['rect'][3]:
            right=figure['rect'][0]*pg.width/100
        if allow_lead and right is None:
            # An illustration belonging to a part may begin a few points
            # before its label. Only move back over a clean, text-free gap.
            leading=[g.y0 for g in pg.graphics if g.x0>pg.width*.5 and
                     g.width>40 and g.height>30 and y-25<g.y0<y<g.y1]
            if leading:
                proposed=min(leading)-2
                if ((row.page,proposed)>=node.start and
                    not any(r.bottom>proposed and r.y<row.y for r in pg.rows)):
                    y=proposed
        y=clear_boundary(doc,pg,row,y,right)
        if y is None:
            return []
        starts.append(max(node.start,(row.page,max(0,y))))
    spans=list(zip(starts,starts[1:]+[node.end]))
    if not scheme:
        for i,(start,end) in enumerate(spans[:-1]):
            # The choice separator belongs to the intact parent. Never
            # produce an extra child page containing only the word OR.
            pg=pages[end[0]]
            last=next((r for r in reversed(pg.rows) if r.y<end[1]),None)
            if not last or last.text.strip().upper()!='OR':
                continue
            cut=last.y-2
            if ((end[0],cut)<=start or any(r.y<cut<r.bottom for r in pg.rows)
                    or any(g.y1>cut and g.y0<end[1] and g.width>5 for g in pg.graphics)):
                continue
            if start[0]<end[0] and last is pg.rows[0] and not any(g.y0<cut for g in pg.graphics):
                cut=0
            spans[i]=(start,(end[0],cut))
    return spans


def aligned_parts(qn, sn, roots, paper, scheme, node_type, paper_doc, scheme_doc, engineering=False):
    """Pair a complete level before descending. Keep the parent on any ambiguity."""
    order=[]

    def visit(key, family=None, depth=0):
        order.append(key)
        if depth>=2:
            return
        choices=set() if engineering and not depth else None
        answers=set() if choices is not None else None
        qrows,style=sequence_rows(qn[key],paper,family,choices)
        srows,_=sequence_rows(sn[key],scheme,style,answers)
        if choices!=answers:
            return
        if not qrows or len(qrows)!=len(srows):
            return
        # Alternatives separated by OR are a single choice, not two
        # independent compulsory tasks. Keep the parent on both sides.
        if depth and any(r.text.strip().lower()=='or'
                         for pg in paper[qn[key].start[0]:qn[key].end[0]+1]
                         for r in pg.rows if (qrows[0][1].page,qrows[0][1].y)<(r.page,r.y)<(qrows[-1][1].page,qrows[-1][1].y)):
            qn[key].flags.append('alternative-options; both options retained together')
            return
        figure=None if depth else side_figure(qn[key],paper,qrows,paper_doc)
        questions=part_spans(qn[key],paper,qrows,False,paper_doc,figure,engineering)
        solutions=part_spans(sn[key],scheme,srows,True,scheme_doc,allow_lead=engineering)
        if not questions or not solutions or any(end<=start for start,end in questions+solutions):
            return
        children=[key+t.upper() for t,_ in qrows]
        if any(k in qn or k in sn for k in children):
            return
        qn[key].figure=figure
        for child,(letter,_),qspan,sspan in zip(children,qrows,questions,solutions):
            for nodes,span in ((qn,qspan),(sn,sspan)):
                nodes[key].children.append(child)
                nodes[child]=node_type(child,key,*span,label=f'({letter})')
        for child,(token,_) in zip(children,qrows):
            if choices and token in choices:
                qn[child].flags.append('alternative-options; both options retained together')
                order.append(child)
            elif figure:
                order.append(child)
            else:
                visit(child,ROMANS if style is ALPHAS else ALPHAS,depth+1)

    for key in roots:
        visit(key)
    return order

def performance_criteria(pages, roots):
    """The Construction Studies rubric follows the model solutions as a second series."""
    result={k:[] for k in roots}
    for i,pg in enumerate(pages):
        if 'performance criteria' not in pg.text[:200].lower():
            continue
        match=re.search(r'^Question\s+(\d+)\b',pg.text[:200],re.I|re.M)
        if match and 'Q'+match[1] in result:
            result['Q'+match[1]].append(i)
    if not all(result.values()):
        raise ValueError('Incomplete performance criteria sequence')
    return result


def shared_setups(nodes,pages,physics=False):
    """Reuse a printed setup until another starts within the same sibling group."""
    intro=re.compile(r'^(?:the (?:table shows|nuclear equation|circuit below|diagram below)|'
                     r'a \d+ V battery|monochromatic light falls|the following data)\b',re.I)
    if physics:
        intro=re.compile(r'^(?:the frequency of|the frequency [a-z] of|the dome of|a string is stretched|a voltage of|a circular coil|a force of|the velocity of the|a wind blows|the magnitude and direction of an induced|a pile driver|after the steel block|the pile driver generates|a student carried out an experiment|the circuit diagram shows|a positively charged particle enters|an electron in a cathode|an electron travels with)\b',re.I)
    for group in nodes.values():
        if (physics and group.parent) or (not physics and (not group.parent or group.figure)):
            continue
        current=None
        earlier=[]
        for key in group.children:
            child=nodes[key]
            child.setup=current
            child.earlier_setups=list(earlier)
            if child.children or child.start[0]!=child.end[0]:
                continue
            pi,y=child.start
            pg=pages[pi]
            start=next((r for r in pg.rows if y+12<r.y<child.end[1]-12 and intro.search(r.text.replace('Ō','ft').replace('Ɵ','ti'))),None)
            if start and key!=group.children[-1]:
                cut=max(y+6,start.y-3)
                if any(r.y<cut<r.bottom for r in pg.rows):
                    continue
                if any(g.y0+3<cut<g.y1-3 and g.width>40 and
                       (not group.figure or g.x0<group.figure['rect'][0]*pg.width/100)
                       for g in pg.graphics):
                    continue
                if physics and current and re.match(r'^(?:The velocity of the|After the steel block)',start.text.replace('Ō','ft'),re.I):
                    earlier.append(current)
                else:
                    earlier=[]
                current=((pi,cut),child.end)
                child.end=(pi,cut)


def geography_keys(doc, node_type):
    """Require a complete, aligned two-column answer grid with seven ruled edges."""
    for page in doc:
        words = page.get_text('words')
        if not re.search(r'PART ONE.*SHORT.ANSWER', ' '.join(w[4] for w in words), re.I):
            continue
        labels = sorted((int(m[1]),w[0],w[1]) for w in words
                        if (m:=re.match(r'^Q\.?(\d{1,2})(?:\(|$)',w[4])))
        if [n for n,x,y in labels] != list(range(1,13)):
            continue
        width,height = page.rect.width,page.rect.height
        rules = [g['rect'] for g in page.get_drawings()
                 if g['rect'].width > width*.29 and g['rect'].height < 2]
        edges = sorted({round(r.y0) for r in rules if r.y0 >= labels[0][2]-8})
        if len(edges)!=7 or any(not 0<=y-edges[i%6]<=8 for i,(_,x,y) in enumerate(labels)):
            continue
        seams = [r.x0 for r in rules if abs(r.y0-edges[-1])<1 and .4*width<r.x0<.6*width]
        if len(seams)!=1:
            continue
        split = seams[0]
        if any((x<split)!=(n<=6) for n,x,y in labels) or any(
                edges[0]<w[1]<edges[-1] and w[0]<split<w[2] for w in words):
            continue
        nodes,regions = {},{}
        for i,(n,x,y) in enumerate(labels):
            key = f'Q{n}'
            top,bottom = edges[i%6:i%6+2]
            left,right = (0,split) if n<=6 else (split,width)
            nodes[key] = node_type(key,None,(page.number,top),(page.number,bottom),label=key)
            regions[key] = [dict(page=page.number+1,rect=[100*left/width,100*top/height,
                                                         100*right/width,100*bottom/height])]
        return nodes,regions
    raise ValueError('Missing or ambiguous Part One answer grid')


def english_one(pages, scheme, node_type):
    """Keep both tasks with their passage and all seven choices with the composing rubric."""
    starts = []
    stop = len(pages)
    for i,page in enumerate(pages[1:],1):
        if scheme and re.search(r'^PAPER 2$',page.text,re.M):
            stop = i
            break
        for row in page.rows:
            match = re.match(r'^TEXT ([123])\s*[–—-]',row.text)
            if match or re.match(r'^SECTION II\s*[–—-]?\s*COMPOSING',row.text):
                if not match and starts and starts[-1][:2]==(4,i):
                    continue
                starts.append((int(match[1]) if match else 4,i,row))
    if [n for n,i,row in starts]!=[1,2,3,4] or (scheme and stop==len(pages)):
        raise ValueError('Incomplete English Paper 1 layout')
    nodes = {}
    for j,(n,i,row) in enumerate(starts):
        last = starts[j+1][1]-1 if j<3 else stop-1
        if n==4 and not scheme:
            last=i
        body = '\n'.join(p.text for p in pages[i:last+1])
        if n==4 and scheme and re.findall(r'^COMPOSING ([1-7])$',body,re.M|re.I)!=list('1234567'):
            raise ValueError('Incomplete composing scheme')
        if n<4 and not all(re.search(rf'QUESTION {letter}\b',body,re.I) for letter in 'AB'):
            raise ValueError('Incomplete passage tasks')
        key = f'Q{n}'
        top = row.y-4
        if not scheme and n<4:
            # Preserve the shaded passage panel, including its upper border.
            top = min([top]+[g.y0-1 for g in pages[i].graphics
                             if g.width>100 and row.y-20<g.y0<top<g.y1])
        if n==4 and not scheme and not re.search(r'^7[.]',body,re.M):
            raise ValueError('Missing final composition prompt')
        nodes[key] = node_type(key,None,(i,top),(last,pages[last].bottom),label=row.text)
    return nodes,list(nodes),[],list(nodes),None


# Junior Cycle question numbers are continuous across sections. The scheme
# can repeat a heading on every page of a multi-page answer.
JUNIOR_COUNTS = {
    'business studies': {18}, 'history': {8}, 'geography': {9,10},
    'science': set(range(14,18)), 'home economics': {13},
    'mathematics': {12,13,14}, 'religious education': {15},
}


def numbered_questions(pages, subject, scheme, node_type, *, junior=True):
    counts = JUNIOR_COUNTS[subject] if junior else {'computer science':{15}, 'geography':{13}}[subject]
    nodes = {}
    pattern = re.compile(r'^(?:Question\s+|Q\.?\s*)(\d{1,2})\b',re.I)
    stop = re.compile(r'^(?:Space for extra work|Additional (?:writing )?space|Optional writing|Page for extra work|'
                      r'Acknowledgements|Do not write on this page|360@|Coimisiún na Scrúduithe|'
                      r'The table below contains .*annotations)',re.I)
    end = None
    for i,pg in enumerate(pages[1:],1):
        if not pg.rows:
            continue
        if not junior and subject=='computer science' and nodes and re.match(r'^Section C\b',pg.text,re.I):
            break
        if not junior and subject=='geography':
            if re.match(r'Geographical Investigation|Copyright notice|Acknowledgements',pg.text,re.I):
                break
            if re.match(r'SECTION 4\s+OPTIONS',pg.text,re.I):
                if len(nodes)!=12 or not re.search(r'Questions 13\s*(?:to|[-–])\s*24',pg.text,re.I):
                    raise ValueError('Unconfirmed essay options')
                nodes['Q12'].end=end
                nodes['Q13']=node_type('Q13',None,(i,pg.rows[0].y-3),label='Questions 13 to 24')
                nodes['Q13'].flags.append('essay-options-13-to-24; keep rubric with all options')
            if 'Q13' in nodes:
                end = (i,pg.bottom)
                continue
            if re.match(r'SECTION 3\s+ELECTIVES',pg.text) and not re.search(r'^Question 7\b',pg.text,re.M):
                continue
        # Writing space can occur between sections as well as after the final task.
        if nodes and re.match(r'^(?:Optional writing|Additional (?:writing )?space)',pg.text,re.I):
            continue
        if nodes and stop.match(pg.text.replace('Ɵ','ti')):
            break
        for row in pg.rows:
            match = pattern.match(row.text.replace('Ɵ','ti'))
            if not junior and not row.text.startswith('Question '):
                continue
            if not match or row.x > .26*pg.width:
                continue
            if scheme and subject=='mathematics' and not TABLE_SOLUTION.search(row.text):
                continue
            n = int(match[1])
            if scheme and nodes and n==len(nodes):
                continue
            if n!=len(nodes)+1:
                raise ValueError(f'Unexpected Q{n} on page {i+1}')
            key = f'Q{n}'
            top = max(0,row.y-4)
            previous = max((r.bottom for r in pg.rows if r.y<row.y),default=0)
            # The shaded header and the right-hand picture may start above
            # the printed number. Never move the boundary over previous text.
            if junior:
                for box in pg.graphics:
                    header = (scheme and 'Marks' in row.text and box.width>18
                              and 12<box.height<65 and row.y-box.y0<20)
                    picture = (not scheme and box.x0>pg.width*.5 and box.width>40
                               and box.height>35 and row.y-box.y0<45)
                    if (header or picture) and previous+1<box.y0<top<box.y1:
                        top=box.y0-1
            if top<previous<row.y:
                top = (previous+row.y)/2
            start = (i,top)
            if nodes:
                nodes[f'Q{n-1}'].end = end if end[0]!=i else start
            nodes[key] = node_type(key,None,start,label=row.first)
            end = (i,pg.bottom)
        if nodes and not pg.text.strip().isdigit():
            end = (i,pg.bottom)
    if len(nodes) not in counts:
        raise ValueError(f'Incomplete numbered sequence ({len(nodes)} roots)')
    nodes[f'Q{len(nodes)}'].end = end
    return nodes,list(nodes),[],list(nodes),end


TABLE_SOLUTION = re.compile(r'Model Solution',re.I)


def later_history(pages,scheme,node_type):
    """Match both the region and the topic number. Keep the two DBQ sources together."""
    def locate(rx,start):
        for i in range(start,len(pages)):
            if re.search(rx,pages[i].text,re.M|re.I):
                return i
        raise ValueError('Missing Later Modern History boundary '+rx)

    period=locate(r'^Later Modern\b',1) if scheme else locate(r'Later Modern',0)
    first=locate(r'^Section 1:\s*Documents',period)
    rubric=locate(r'^Section 2(?:: Ireland)?\s+and\s+Section 3',first+1) if scheme else None
    essays=locate(r'^Section 2:\s*Ireland',rubric+1 if rubric else first+1)
    stop=locate(r'^Early Modern\b' if scheme else r'^Copyright notice',essays+1)
    nodes={'Q1':node_type('Q1',None,(first,0),((rubric or essays)-1,pages[(rubric or essays)-1].bottom),
                          label='Documents-based question')}
    nodes['Q1'].history_topic='Document analysis'
    previous=None
    for i in range(essays,stop):
        pg=pages[i]
        if not pg.text.strip() or pg.text.strip().isdigit():
            continue
        for ri,row in enumerate(pg.rows):
            match=re.match(r'^(Ireland|Europe and the wider world)\s*:\s*Topic\s+([1-6])\b',row.text,re.I)
            if match:
                key=('Q2' if match[1].lower()=='ireland' else 'Q3')+chr(64+int(match[2]))
                topic=pg.rows[ri+1].text if ri+1<len(pg.rows) else row.text
            elif re.match(r'^(?:Extra Section A questions|Answer the questions below if you are following)',row.text,re.I):
                key='Q4'
                topic='Alternative source question'
            else:
                continue
            if key in nodes:
                raise ValueError('Duplicate History topic '+key)
            start=(i,max(0,row.y-4))
            if previous and nodes[previous].start[0]==i:
                nodes[previous].end=start
            nodes[key]=node_type(key,None,start,label=row.text)
            nodes[key].history_topic=topic
            previous=key
        if previous:
            nodes[previous].end=(i,pg.bottom)
    if len([k for k in nodes if k.startswith(('Q2','Q3'))])!=11:
        raise ValueError('Incomplete Later Modern topic list '+str(list(nodes)))
    return nodes,{k:list(range(rubric,essays)) for k in nodes if k!='Q1'} if scheme else {}
