#!/usr/bin/env python3
"""Candidate-only extraction of structured SEC papers.
No stored coordinates, pre-existing question trees, AI calls, or paper-specific rules.
Outputs every detected scope, including unmatched scheme rows and explicit review flags.
"""
from __future__ import annotations
import argparse, html, json, os, re, shutil, tempfile, textwrap, unicodedata, zipfile
from pathlib import Path
from dataclasses import dataclass, field
import fitz
import subjects
import language_layouts
import standalone
import topics
from question_types import response_types, estimate_difficulty
from crop_export import digest, export_pdf, MAX_BYTES

ROMANS = ('i','ii','iii','iv','v','vi','vii','viii','ix','x')
ROOT = re.compile(r'^\s*(?:Question\s+|Q\s*)(\d{1,2})(?=\s*(?:$|\(|:|[–—-]|Model\s+Solution|Marks?\b))',re.I)
PART = re.compile(r'^\s*\(([a-z]{1,5})\)',re.I)
STOP = re.compile(r'^\s*(?:page for extra work|additional space|extra work|blank page|do not write on this page|end of examination|end of paper)\b',re.I)
SOLUTION = re.compile(r'(?:model solutions?\s*(?:&|and)\s*marking notes|detailed marking scheme)\s*[–—:\-]?\s*paper\s*([123])\b',re.I)
COMPONENT = re.compile(r'^\s*Paper\s+([123])\s*(?:[–—-].*)?$',re.I)
TABLE_COMPONENT = re.compile(r'^Paper\s+([123])\s*:\s*Marking Scheme$',re.I)
TABLE_HEADER = re.compile(r'^(?:P[12]\s+)?Q\s*(\d{1,2})\s+Model Solutions?\b',re.I)
CONTEXT_REF = re.compile(r'\b(?:diagram|graph|table|figure|passage|information|data)\s+(?:above|from (?:part|question)|in (?:part|question)|given (?:above|earlier)|shown (?:above|earlier))\b',re.I)
DEPEND = re.compile(r'\b(?:hence|using (?:your|the) (?:answer|result)|(?:answer|result) (?:from|in|to) (?:part|question)|(?:from|in|using) part\s*\(|(?:above|previous) (?:result|answer))\b',re.I)
TOPICS = {'Complex numbers':r'complex|argand|de moivre','Differentiation':r'differentiat|derivative|stationary point','Integration':r'integrat|antiderivative','Sequences and series':r'geometric series|sequence|arithmetic series','Financial mathematics':r'interest rate|annuit|loan|repayment|apr','Logarithms':r'logarithm|\blog\b','Proof by induction':r'induction','Probability':r'probability|random variable','Trigonometry':r'trigonomet|\bsin\b|\bcos\b|\btan\b','Geometry':r'construct|triangle|circle|symmetry','Algebra':r'equation|factoris|polynomial|inequalit','Statistics':r'standard deviation|regression|confidence interval|mean|median','Functions':r'function|injective|surjective|one.to.one'}

TOPICS.update({
    'Coordinate geometry': r'\b(?:slope|midpoint|perpendicular bisector|equation of (?:the )?line)\b|(?s:\bline\b.{0,90}\bpoint\b|\bpoint\b.{0,90}\bline\b)',
    'Mensuration': r'\b(?:cuboids?|spheres?|cones?|cylinders?|surface area|cubes?)\b',
    'Counting': r'\b(?:permutations?|combinations?|factorial|how many (?:such |of these |of the )?codes)\b',
    'Rates of change and motion': r'\b(?:acceleration|speed|velocity|km/hour|km/h)\b',
    'Limits': r'\b(?:following limit|limit of|lim)\b',
    'Number systems': r'\b(?:irrational|rational) numbers?\b',
})
TOPICS['Geometry'] += r'|\b(?:angles?|parallel|quadrilateral|polygon|similar triangles)\b|∠'
TOPICS['Probability'] += r'|\b(?:tree diagram|spinner|randomly selected|equally likely|expected frequency)\b'
TOPICS['Differentiation'] += r'|\blocal (?:minimum|maximum)\b'
TOPICS['Algebra'] += r'|\bis a factor of\b|\bexpress \w in terms of\b|\|[^|\n]{1,30}\|\s*=|\bsolve for\b'
TOPICS['Integration'] += r'|(?:∫|න)[^\n]{0,65}\bdx\b'

def norm(s): return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',s)).strip()

@dataclass
class Row:
    page:int; x:float; y:float; bottom:float; text:str; first:str; segments:list
@dataclass
class PageInfo:
    width:float; height:float; rows:list; top:float; bottom:float; rules:list; graphics:list; text:str; scanned:bool=False; dividers:list=field(default_factory=list)
@dataclass
class Node:
    key:str; parent:str|None; start:tuple; end:tuple|None=None; children:list=field(default_factory=list); label:str=''; flags:list=field(default_factory=list); setup:tuple|None=None; figure:dict|None=None; earlier_setups:list=field(default_factory=list)

def blank_header_strip(page,rect):
    """Only exempt a short blank strip or a uniform horizontal rule."""
    if not (0<rect.height<25 and 100<rect.width<1400 and rect.y1<page.rect.height*.15
            and page.rect.contains(rect)):
        return False
    pix=page.get_pixmap(clip=rect,dpi=144,colorspace=fitz.csGRAY,alpha=False,annots=False)
    data=pix.samples
    ink_rows=0
    for y in range(pix.height):
        line=data[y*pix.stride:(y+1)*pix.stride]
        if min(line,default=255)<250:
            if max(line[2:-2],default=255)-min(line[2:-2],default=255)>2:
                return False
            ink_rows+=1
    return ink_rows<=3


def join_image_tiles(images):
    """PDF producers can encode one drawing as consecutive horizontal strips."""
    merged=[]
    for rect in sorted(images,key=lambda r:(round(r.x0),round(r.x1),r.y0)):
        if merged:
            prev=merged[-1]
            if (abs(prev.x0-rect.x0)<.5 and abs(prev.x1-rect.x1)<.5
                    and abs(prev.y1-rect.y0)<.75 and rect.width>40):
                merged[-1]=prev | rect
                continue
        merged.append(rect)
    return merged


def inspect(doc):
    pages=[]
    for i,p in enumerate(doc):
        w,h=p.rect.width,p.rect.height; fragments=[]
        for b in p.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks']:
            for line in b.get('lines',[]):
                s=norm(''.join(sp['text'] for sp in line['spans']))
                if not s: continue
                r=fitz.Rect(line['bbox'])*p.rotation_matrix
                fragments.append((r,s))
        fragments.sort(key=lambda t:(t[0].y0,t[0].x0))
        bands=[]
        for r,s in fragments:
            # Join labels emitted in separate cells/spans at the same baseline.
            if bands and abs(r.y0-bands[-1][0][0].y0)<=4: bands[-1].append((r,s))
            else: bands.append([(r,s)])
        rows=[]
        for band in bands:
            band.sort(key=lambda t:t[0].x0); r=band[0][0]
            rows.append(Row(i,r.x0,min(x.y0 for x,_ in band),max(x.y1 for x,_ in band),norm(' '.join(s for _,s in band)),band[0][1],band))
        foot=[r.y for r in rows if r.y>h*.83 and re.search(r'^Leaving Cer(?:tifi|Ɵfi)cate|Junior Cycle|Marking Scheme|Mathematics,? Paper|^\d+\s*\|\s*P a g e$',r.text,re.I)]
        bodybottom=min(foot)-3 if foot else h
        body=[r for r in rows if r.y<bodybottom and r.bottom>h*.025]
        rules=[];graphics=[];dividers=[]
        for d in p.get_drawings():
            r=fitz.Rect(d['rect'])*p.rotation_matrix
            # Keep horizontal extents so internal graphs cannot split labels.
            if r.width>w*.35 and r.height<1.6:
                dividers.append((r.x0,r.y0,r.x1))
            # Flat white paragraph fills and narrow grey question-number
            # backgrounds are not figures. Retain all strokes and images.
            fill=d.get('fill') or ()
            solid=(d['type']=='f' and len(d['items'])==1 and d['items'][0][0]=='re'
                   and len(fill) in (1,3) and max(fill)-min(fill)<.01)
            backdrop=solid and (min(fill)>.995 or
                (min(fill)>.7 and r.x1<w*.19 and r.width<w*.07 and r.height>80))
            if not backdrop and r.width<w*.98 and r.y0<bodybottom and r.y1>0:
                graphics.append(r)
            if r.width>w*.35 and r.height<1.6: rules.append(r.y0)
            for item in d['items']:
                if item[0]=='l':
                    a,b=item[1]*p.rotation_matrix,item[2]*p.rotation_matrix
                    if abs(a.y-b.y)<.8 and abs(a.x-b.x)>w*.35: rules.append(a.y);dividers.append((min(a.x,b.x),a.y,max(a.x,b.x)))
                elif item[0]=='re':
                    a=fitz.Rect(item[1])*p.rotation_matrix
                    if a.width>w*.35: rules.extend([a.y0,a.y1]);dividers.extend((a.x0,y,a.x1) for y in (a.y0,a.y1))
        # Also retain raster figures; full width crops avoid trimming their sides.
        images=[]
        for im in p.get_image_info():
            r=fitz.Rect(im['bbox'])*p.rotation_matrix
            if r.y0<bodybottom: images.append(r)
        graphics.extend(join_image_tiles(images))
        if foot:
            # A caption or illustration at the right edge can extend below
            # the left footer's first baseline. Preserve that final strip.
            tails=[b.y1 for r in body for b,_ in r.segments if b.x0>w*.55]
            tails.extend(g.y1 for g in graphics if g.x0>w*.55 and g.width>20 and g.height>12)
            if any(bodybottom<v<=bodybottom+18 for v in tails):
                bodybottom=min(h,max(v for v in tails if v<=bodybottom+18)+2)
        top=0; text='\n'.join(r.text for r in body)
        scanned=not body and bool(p.get_images())
        if scanned and len(images)==1 and blank_header_strip(p,images[0]):
            scanned=False
        pages.append(PageInfo(w,h,body,top,bodybottom,sorted(set(rules)),graphics,text,scanned,dividers))
    return pages

def boundary(pg,row,scheme):
    y=max(pg.top,row.y-4)
    if scheme:
        near=[v for v in pg.rules if row.y-18<=v<=row.y+1]
        if near: y=max(pg.top,max(near)-.6)
    else:
        # Formula glyphs can start above the printed label. A preceding wide
        # answer box is a safe lower bound; include the entire formula band.
        previous=[r.y1 for r in pg.graphics if r.width>pg.width*.55 and r.height>20 and r.y1<=row.y-2]
        floor=max(previous,default=pg.top)
        # A new setup may precede the part label after a closed answer box.
        # Keep the new definition and any figure together, leaving the box intact.
        setup=[r for r in pg.rows if floor+1<r.y<row.y-6]
        if labels(row.first) and floor and row.y-floor<155 and any(
            re.search(r'^(?:a (?:different|new|second) (?:function|model|graph)|the point \w+ is on\b)',r.text,re.I)
            for r in setup
        ):
            return floor+1
        if labels(row.first) and row.y<pg.height*.13 and any(
            g.y0<y-5 and g.y1>y+3 and 15<g.width<pg.width*.7 for g in pg.graphics
        ) and not any(ROOT.match(r.text) or labels(r.first) for r in pg.rows if r.y<row.y):
            return max(0,min(r.y for r in pg.rows)-4)
        nearby=[r.y for r in pg.rows if r is not row and r.x>row.x+10 and r.bottom>row.y+1 and row.y-20<=r.y<row.y]
        if nearby and min(nearby)>floor+1:
            y=max(floor+.5,min(y,min(nearby)-3))
    return y

def labels(s):
    out=[]
    while True:
        m=PART.match(s)
        if not m: break
        token=m[1].lower()
        if len(token)>1 and token not in ROMANS: break
        out.append(token); s=s[m.end():]
    return out

def component(pages):
    found=set()
    for pg in pages[:3]:
        for r in pg.rows:
            m=COMPONENT.match(r.first)
            if m: found.add(m[1])
    return next(iter(found)) if len(found)==1 else None

def table_covers(pages):
    prefixed = [(r.text[1],i) for i,pg in enumerate(pages) for r in pg.rows
                if r.text.startswith('P') and TABLE_HEADER.match(r.text)]
    if prefixed:
        for i,entry in enumerate(prefixed):
            if not i or prefixed[i-1][0]!=entry[0]:
                yield entry
        return
    for pg in pages:
        for row in pg.rows:
            match = TABLE_COMPONENT.fullmatch(row.text)
            if not match and len(pg.rows) <= 16 and any(
                r.text.lower() == 'marking scheme' for r in pg.rows
            ):
                match = re.fullmatch(r'Paper\s+([123])', row.text, re.I)
            if not match and len(pg.rows)<=12 and 'Mathematics' in pg.text:
                candidate=re.fullmatch(r'Paper\s+([123])',row.text,re.I)
                if candidate and any(re.search(
                    rf'Structure of the marking scheme\s*[–—:-]\s*Paper\s+{candidate[1]}\b',
                    following.text,re.I) for following in pages[row.page+1:row.page+3]):
                    match=candidate
            if match:
                yield match[1], row.page

SCALE_ROW=re.compile(r'\bScale\s+\d+[A-Z]\b',re.I)


def foundation_cells(pg,header,limit,cells):
    """Use printed credit rows rather than the distance between stacked labels."""
    rows=[r for r in pg.rows if header.y<r.y<limit]
    scales=[r for r in rows if SCALE_ROW.search(r.text)]
    if not scales or not cells:
        return cells
    grouped=[]
    for i,scale in enumerate(scales):
        bottom=scales[i+1].y-6 if i+1<len(scales) else limit
        band=[r for r in rows if scale.y-6<=r.y<bottom]
        lab=[r for r in band if abs(r.x-header.x)<6 and labels(r.first)]
        if not lab or lab[0].y-scale.y>18:
            return cells
        # Some labels include '&', commas, or repeated labels in the solution.
        tokens=[]
        for r in lab:
            for t in labels(re.sub(r'[, &]+','',r.first)):
                if t not in tokens:tokens.append(t)
        if len(tokens)==1 and tokens[0] not in ROMANS:
            roman=[t for r in band for b,v in r.segments if 18<b.x0-header.x<36
                   for t in labels(v) if t in ROMANS]
            if roman==['i','ii']:
                tokens+=roman
        grouped.append([scale,tokens,lab[-1].y])
    return grouped


def printed_scales(text):
    # A repeated progression after an explicit alternative describes the
    # same credit, even when both solution methods occupy a parent crop.
    text=re.sub(r'(?im)^or\s*\n(Scale\s+\d+[A-Z]\s*\([^\n)]+\))',
                lambda m:'' if m[1] in text[:m.start()] else m[0],text)
    return re.findall(r'\bScale\s*(\d+[A-Z])\b',text,re.I)


def table_scheme(pages,paper_component):
    """Combined schemes with explicit component covers and ruled model-solution rows.
    Return None for other layouts; never guess a component if this layout is detected.
    The printed alpha/roman label column is independent of equation/notes columns.
    """
    covers=list(table_covers(pages))
    if [c for c,_ in covers]==['2'] and 'Mathematics' in pages[0].text:
        # Some combined schemes start directly with the first marking rubric.
        chapters=[(m[1],i) for i,pg in enumerate(pages) if (m:=re.match(
            r'Marking Scheme\s*[–—:-]\s*Paper ([12]), Section A and Section B\b',pg.text,re.I))]
        if [c for c,_ in chapters]==['1','2'] and chapters[0][1]<covers[0][1]<chapters[1][1]:
            covers.insert(0,chapters[0])
    if not covers and 'Mathematics' in pages[0].text:
        dividers=[(m[1],i) for i,pg in enumerate(pages) if (m:=re.match(
            r'Structure of the marking scheme\s*[-–—:]\s*Paper ([12])\b',pg.text,re.I))]
        if [c for c,_ in dividers]==['1','2']:
            covers=dividers
        elif not dividers and not paper_component and 'Foundation Level' in pages[0].text:
            covers=[(None,0)]
    if not covers:return None
    matching=[i for i,(c,_) in enumerate(covers) if c==paper_component]
    if len(matching)!=1:return {},[],['scheme-component-ambiguous'],[],None
    ci=matching[0]; first=covers[ci][1]; last=covers[ci+1][1] if ci+1<len(covers) else len(pages)
    nodes={}; roots=[]; order=[]; issues=[]; root=None; alpha=None; roman=None; last_leaf=None; stop=None
    def add(key,parent,start,label):
        if key in nodes:return False
        nodes[key]=Node(key,parent,start,label=label);order.append(key)
        if parent:nodes[parent].children.append(key)
        else:roots.append(key)
        return True
    def label_rules(pg):
        return [y for left,y,right in pg.dividers if left<=column+1 and right>column+15]
    def first_rule(pg,y):
        # Older tables draw the solution and notes borders separately.
        # A border may stop just outside the narrow label column.
        v=[a for a in pg.rules if y-28<=a<=y+3]
        return max(0,max(v)-.9) if v else max(0,y-4)
    def last_rule(pg,y):
        v=[a for a in pg.rules if a>y+8 and a<pg.bottom]
        return min(pg.bottom,max(v)+.8) if v else pg.bottom
    for pi in range(first,last):
        pg=pages[pi]; headers=[r for r in pg.rows if r.x<pg.width*.21 and TABLE_HEADER.match(r.text)]
        # A continued table can omit its heading. Require the previous column,
        # a ruled opening cell and a printed scale before carrying its root.
        if not headers and root and pi == last_table_page + 1 and re.search(r'\bScale\s*\d+[A-Z]',pg.text,re.I):
            lead = next((r for r in pg.rows if abs(r.x-column)<=8 and labels(r.first)),None)
            if lead and lead.y < pg.height*.16 and any(abs(y-lead.y)<10 for y in pg.rules):
                headers=[Row(pi,column,0,0,root+' Model Solution','',[])]
        if not headers:
            # Never include appendix or unrelated pages in this parser. A page
            # without a repeated table heading is a reviewable coverage gap.
            if root:
                if any(re.search(r'Marcanna Breise|bonus marks|additional marks',r.text,re.I) for r in pg.rows):break
                if pg.rows and any(r.x<pg.width*.21 and labels(r.first) for r in pg.rows):issues.append(f'scheme-unheaded-continuation:page-{pi+1}')
            continue
        for hi,h in enumerate(headers):
            column=h.x
            last_table_page=pi
            k='Q' +str(int(TABLE_HEADER.match(h.text)[1]));top=first_rule(pg,h.y)
            if k!=root:
                if k in nodes:return {},[],issues+['scheme-component-ambiguous'],[],None
                if roots and int(k[1:])!=int(roots[-1][1:])+1:issues.append(f'nonconsecutive-scheme-root:{k}')
                add(k,None,(pi,top),h.text);root=k;alpha=roman=None
            next_y=headers[hi+1].y if hi+1<len(headers) else pg.bottom
            separators=label_rules(pg)
            cells=[]
            for row in pg.rows:
                if not h.y<row.y<next_y or not -8<=row.x-h.x<=16:continue
                tokens=labels(row.first)
                if not tokens:continue
                if (cells and SCALE_ROW.search(row.text) and
                        any(SCALE_ROW.search(r.text) for r in pg.rows if cells[-1][0].y<=r.y<row.y)):
                    cells.append([row,tokens,row.y])
                elif cells and row.y-cells[-1][2]<=24 and not any(
                    cells[-1][2]+5<v<row.y-2 for v in separators
                ):
                    cells[-1][1].extend(tokens)
                    cells[-1][2]=row.y
                else:
                    cells.append([row,tokens,row.y])
            if (len(cells)==1 and last_leaf and cells[0][1]==labels(nodes[last_leaf].label)
                    and re.search(r'^cntd\b',pg.text,re.M|re.I)
                    and nodes[last_leaf].start[0]==pi-1 and re.match(r'Q\d+',last_leaf)[0]==root
                    and not re.search(r'\bScale\s*\d',pg.text,re.I)):
                cells=[]
            if 'Foundation Level' in pages[0].text:
                cells=foundation_cells(pg,h,next_y,cells)
            units=[]; shared_pairs=[]
            for row,toks,_ in cells:
                # Some exporters merge the first solution label into the label column.
                if len(toks)==3 and toks[0]==toks[2] and len(toks[0])==1:
                    toks=toks[:2]
                # Repeated alpha prefixes on stacked Roman labels share one scale.
                if (len(toks)>=4 and len(toks)%2==0 and len(set(toks[::2]))==1
                        and all(t in ROMANS for t in toks[1::2])):
                    toks=toks[:1]+toks[1::2]
                if (len(toks)>2 and len(toks[0])==1 and toks[-1] not in ROMANS
                        and 'Foundation Level' in pages[0].text):
                    start=(pi,first_rule(pg,row.y))
                    keys=[]
                    for token in toks:
                        if token not in ROMANS:
                            alpha=root+token.upper()
                            add(alpha,root,start,row.first)
                            keys.append(alpha)
                        elif keys:
                            key=alpha+token.upper()
                            add(key,alpha,start,row.first)
                            keys.append(key)
                    leaves=[k for k in keys if not nodes[k].children]
                    for k in leaves:nodes[k].flags.append('shared-cell')
                    shared_pairs.extend((leaves[0],k) for k in leaves[1:])
                    units.append(leaves[0])
                    continue
                # Consecutive alpha labels stacked in one marking cell.
                if (len(toks)==2 and all(len(t)==1 for t in toks)
                        and toks[1] not in ROMANS and ord(toks[1])==ord(toks[0])+1):
                    left,right=(root+t.upper() for t in toks)
                    if left in nodes or right in nodes:
                        issues.append(f'duplicate-scheme-unit:{left}:page-{pi+1}')
                        continue
                    start=(pi,first_rule(pg,row.y))
                    for key in (left,right):
                        add(key,root,start,row.first)
                        nodes[key].flags.append('shared-cell')
                    shared_pairs.append((left,right))
                    units.append(left)
                    alpha=right;roman=None
                    continue
                # One physical marking cell can cover only a subset of siblings.
                if len(toks)>2 and len(toks[0])==1 and all(t in ROMANS for t in toks[1:]):
                    alpha=root+toks[0].upper()
                    keys=[alpha+t.upper() for t in dict.fromkeys(toks[1:])]
                    if any(k in nodes for k in keys):
                        issues.append(f'duplicate-scheme-unit:{alpha}:page-{pi+1}')
                        continue
                    start=(pi,first_rule(pg,row.y))
                    if alpha not in nodes:add(alpha,root,start,f'({toks[0]})')
                    for key in keys:
                        add(key,alpha,start,row.first)
                        nodes[key].flags.append('shared-cell')
                    shared_pairs.extend((keys[0],key) for key in keys[1:])
                    units.append(keys[0])
                    roman=toks[-1]
                    continue
                if not toks:continue
                if len(toks)>=2 and len(toks[0])==1 and toks[1] in ROMANS:
                    a=root+toks[0].upper();key=a+toks[1].upper()
                    start=(pi,first_rule(pg,row.y))
                    if a not in nodes:add(a,root,start,f'({toks[0]})')
                    alpha=a;roman=toks[1]
                elif len(toks)==1 and toks[0] in ROMANS and alpha and (len(toks[0])>1 or roman is not None):
                    key=alpha+toks[0].upper();start=(pi,first_rule(pg,row.y));a=alpha
                elif len(toks)==1 and len(toks[0])==1:
                    key=root+toks[0].upper();start=(pi,first_rule(pg,row.y));a=root;alpha=key;roman=None
                else:issues.append(f'unrecognised-table-label:page-{pi+1}');continue
                if key in nodes:
                    issues.append(f'duplicate-scheme-unit:{key}:page-{pi+1}');continue
                add(key,a,start,row.first);units.append(key)
            if (not cells and last_leaf and nodes[last_leaf].start[0]==pi-1
                    and re.match(r'Q\d+',last_leaf)[0]==root and not re.search(r'\bScale\s*\d',pg.text,re.I)
                    and any(r.y>h.bottom and r.x>column+18 for r in pg.rows)
                    and len(pg.rules)>=3 and len(headers)==1):
                # A repeated header without a new label or scale continues the previous solution.
                stop=(pi,last_rule(pg,h.y))
                for node in nodes.values():
                    if node.start==nodes[last_leaf].start:node.end=stop
                continue
            if not units:issues.append(f'no-labelled-scheme-units:page-{pi+1}');continue
            for u,v in zip(units,units[1:]):nodes[u].end=nodes[v].start
            # Last cell finishes at its table's closing rule, not at an appendix.
            end_y=first_rule(pg,headers[hi+1].y) if hi+1<len(headers) else last_rule(pg,nodes[units[-1]].start[1])
            nodes[units[-1]].end=(pi,end_y);last_leaf=units[-1];stop=(pi,end_y)
            for left,right in shared_pairs:
                nodes[right].end=nodes[left].end
    if not roots:return {},[],issues+['no-explicit-question-headings'],[],None
    for key in reversed(order):
        n=nodes[key]
        if n.children:
            n.end=nodes[n.children[-1]].end
    return nodes,roots,issues,order,stop

def detect(pages,scheme=False,paper_component=None):
    if scheme:
        special=table_scheme(pages,paper_component)
        if special is not None:return special
    nodes={}; roots=[]; issues=[]; anchors=[]; root=None; alpha=None; alpha_x=0; roman=None; repeat_header=None; stop=None; stopped=False
    # Detailed solution headings disambiguate combined schemes and exclude summary tables.
    headings=[]
    if scheme:
        for pg in pages:
            for row in pg.rows:
                m=SOLUTION.search(row.text)
                if m: headings.append((m[1],(row.page,row.y)))
        if headings:
            selected=[i for i,(n,_) in enumerate(headings) if n==paper_component] if paper_component else list(range(len(headings)))
            if len(selected)!=1: return {},[],['scheme-component-ambiguous'],[],None
            j=selected[0]; begin=headings[j][1]; end=headings[j+1][1] if j+1<len(headings) else None
            if end:
                next_component=headings[j+1][0]
                # A combined scheme often has a cover and several general-notes
                # pages before its next detailed solutions section. Exclude these
                # from the last question in the selected component.
                headings_before=[]
                for pg in pages:
                    for row in pg.rows:
                        pos=(row.page,row.y)
                        if not begin<pos<end:continue
                        pattern=rf'^(?:Paper\s+{next_component}\s*$|(?:Structure of the marking scheme|General notes on the marking|Palette of annotations available to examiners)\s*[–—:\-]\s*Paper\s+{next_component}\b)'
                        if re.search(pattern,row.text,re.I):headings_before.append((row.page,0))
                if headings_before:end=min(headings_before)
        else: begin=(0,0);end=None
    else: begin=(0,0);end=None
    def add(key,parent,pos,label):
        if key in nodes:
            issues.append(f'duplicate-anchor:{key}:page-{pos[0]+1}');return False
        nodes[key]=Node(key,parent,pos,label=label)
        if parent: nodes[parent].children.append(key)
        else: roots.append(key)
        anchors.append(key);return True
    for pg in pages:
        if stopped: break
        for row in pg.rows:
            pos=(row.page,row.y)
            if pos<begin: continue
            if end and pos>=end: stop=end;stopped=True;break
            if root and not scheme and re.match(
                r'^(?:you may use this page for extra work|do not write on this page|blank page)\b',
                row.text,re.I
            ) and row is pg.rows[0]:
                stop=(row.page,0);stopped=True;break
            if root and not scheme and row.x<pg.width*.4 and STOP.match(row.text) and len(row.text.split())<=12:
                stop=(row.page,boundary(pg,row,False));stopped=True;break
            if row.x>pg.width*(.27 if not scheme else .21): continue
            # Explicit root heading; no 'Question 3 is ...' prose reference.
            m=ROOT.match(row.text)
            if m:
                n=int(m[1]);key=f'Q{n}'
                if not scheme and not re.match(r'^Question\s+\d+\s*(?:\(\s*\d+\s*marks?\s*\)|$|[:–—-])',row.text,re.I): continue
                if scheme and re.search(r'summary|structure of the marking',pg.text,re.I) and not re.search(r'model solution',row.text,re.I): continue
                if key==root and scheme:
                    repeat_header=(row.page,boundary(pg,row,True));continue
                if key in nodes:
                    issues.append(f'root-number-restarted:{key}:page-{row.page+1}')
                    if scheme: return {},[],issues+['scheme-component-ambiguous'],[],None
                    continue
                # Before first explicit root, ignore question references in instructions.
                if not roots and n!=1: issues.append(f'first-question-is-{key}')
                elif roots and n!=int(roots[-1][1:])+1: issues.append(f'nonconsecutive-root:{roots[-1]}->{key}')
                start=(row.page,boundary(pg,row,scheme));add(key,None,start,row.text);root=key;alpha=roman=None;repeat_header=None
                rest=row.text[m.end():].lstrip()
                # Root and first child printed together (Q1(a)). Marks parentheses aren't labels.
                tokens=labels(rest)
            else:
                if not root: continue
                # A line-wrapped list of references is not the first prompt.
                if not scheme and re.match(r'^\([a-z]\)\s*\([ivx]+\)\s*,\s*\([a-z]\)\s*\([ivx]+\)',row.text,re.I):
                    continue
                if not scheme and row.first.lower()=='(m)' and alpha!=root+'L' and re.search(r'\bdistance\b',pg.text,re.I):
                    continue
                tokens=labels(row.text)
            if not tokens: continue
            y=boundary(pg,row,scheme)
            # A repeated table header immediately before the first label on a continuation page
            # belongs to that row, not to the previous leaf.
            if repeat_header and repeat_header[0]==row.page and 0<=y-repeat_header[1]<=35:
                y=repeat_header[1]
            repeat_header=None
            for j,t in enumerate(tokens):
                is_roman=t in ROMANS and alpha is not None and (len(t)>1 or j>0 or row.x>alpha_x+7 or roman is not None or t=='i' and alpha[-1]!='H')
                if is_roman:
                    key=alpha+t.upper();parent=alpha
                    if roman and ROMANS.index(t)!=ROMANS.index(roman)+1: issues.append(f'roman-order:{key}')
                    if not roman and t!='i': issues.append(f'missing-first-roman:{key}')
                    if add(key,parent,(row.page,y),f'({t})'): roman=t
                elif len(t)==1:
                    key=root+t.upper();parent=root
                    if alpha and ord(t)!=ord(alpha[-1].lower())+1: issues.append(f'alpha-order:{key}')
                    if not alpha and t!='a': issues.append(f'missing-first-alpha:{key}')
                    if add(key,parent,(row.page,y),f'({t})'): alpha=key;alpha_x=row.x;roman=None
                else: issues.append(f'orphan-label:{root}:{t}:page-{row.page+1}')
    if not roots: return nodes,roots,issues+['no-explicit-question-headings'],anchors,None
    if not scheme and stop is None:issues.append('no-explicit-end-marker; trailing coverage needs review')
    if stop is None:
        if end: stop=end
        else:
            # Stop after the last page with body content; leave actual answer space intact.
            last=max((i for i,p in enumerate(pages) if p.rows or p.graphics),default=len(pages)-1)
            stop=(last,pages[last].bottom)
    # Next node which is not a descendant closes the subtree.
    for i,k in enumerate(anchors):
        n=nodes[k];j=i+1
        while j<len(anchors):
            a=nodes[anchors[j]].parent;desc=False
            while a:
                if a==k: desc=True;break
                a=nodes[a].parent
            if not desc: break
            j+=1
        n.end=nodes[anchors[j]].start if j<len(anchors) else stop
        if not scheme:
            for pi in range(n.start[0]+1,n.end[0]+1):
                section=[r for r in pages[pi].rows if re.match(r'^Section\s+[A-Z]\b',r.text,re.I) and r.y<n.end[1] and pi==n.end[0]]
                if section:n.end=(pi,0);break
        if n.end<=n.start: n.flags.append('empty-or-overlapping-boundary')
    if not scheme:
        # A fresh scenario after a continuation notice can be separated from
        # its first label by a whole diagram. Do not assign it to the preceding
        # part or carry it into unrelated questions on the same page.
        for pi,pg in enumerate(pages):
            if not pi or not re.search(r'continues on the next page\.?\s*$',pages[pi-1].text,re.I):
                continue
            on_page=[nodes[k] for k in anchors if nodes[k].start[0]==pi]
            if not on_page or not on_page[0].parent:continue
            first=on_page[0]
            prefix=[r for r in pg.rows if r.bottom<=first.start[1]+1]
            if not prefix or sum(len(r.text) for r in prefix)<50:continue
            if not any(re.search(r'\b(?:is|are|has|takes|sells|there|shown)\b',r.text,re.I) for r in prefix):
                continue
            root_key=ancestor(nodes,first.key)
            for prior in nodes.values():
                if prior.end==first.start and prior.start[0]<pi:
                    prior.end=(pi,0)
            for current in on_page:
                if ancestor(nodes,current.key)!=root_key:break
                current.setup=((pi,0),first.start)
    return nodes,roots,issues,anchors,stop

def rectangles(pages,start,end,trim_end=False):
    if not start or not end or end<=start:return []
    out=[]
    for i in range(start[0],end[0]+1):
        pg=pages[i];top=start[1] if i==start[0] else pg.top;bottom=end[1] if i==end[0] else pg.bottom
        bottom=min(bottom,pg.bottom);top=max(0,top)
        if trim_end and bottom>=pg.bottom-.5:
            # Scheme-only whitespace reduction. Leave the answer-writing space
            # of the paper untouched. Keep every observed text/image/vector end.
            ends=[r.bottom for r in pg.rows if r.bottom>top and r.y<bottom]
            ends += [r.y1 for r in pg.graphics if r.y1>top and r.y0<bottom]
            if ends:bottom=min(bottom,max(ends)+8)
        if bottom-top<2: continue
        # When a boundary starts at the top of a new source page, do not export a blank strip.
        if i==end[0] and i!=start[0] and not any(top<=r.y<bottom for r in pg.rows) and not any(r.y1>top and r.y0<bottom for r in pg.graphics):continue
        out.append({'page':i+1,'rect':[0,round(top/pg.height*100,6),100,round(bottom/pg.height*100,6)]})
    return out

def scheme_regions(nodes,key,pages):
    if not key:return []
    n=nodes[key]
    # Where the table parser supplies isolated per-row bounds, group by union
    # of member regions rather than bridging unrelated pages or appendix text.
    if n.children:
        rr=[r for k in members(nodes,key) for r in rectangles(pages,nodes[k].start,nodes[k].end,True)]
        result=[]
        for r in rr:
            if result and r['page']==result[-1]['page'] and r['rect'][1]<=result[-1]['rect'][3]+.25:
                result[-1]['rect'][3]=max(result[-1]['rect'][3],r['rect'][3])
            else:result.append(r)
        return result
    return rectangles(pages,n.start,n.end,True)

def first_prompt_end(nodes,key,pages):
    n=nodes[key];pi,top=n.start;pg=pages[pi]
    end=n.end[1] if n.end[0]==pi else pg.bottom
    # Only use a visually detectable, wide answer grid/box as a cutoff.
    candidates=[g.y0 for g in pg.graphics if g.width>pg.width*.55 and g.height>25 and top+5<g.y0<end]
    if not candidates:return None
    cutoff=min(candidates)-2
    if cutoff<=top+3:return None
    return (pi,cutoff)

def context_for(nodes,key,pages):
    chain=[];parent=nodes[key].parent
    while parent:
        chain.append(parent);parent=nodes[parent].parent
    out=[];n=nodes[key]
    for a in reversed(chain):
        parent=nodes[a];first=nodes[parent.children[0]];end=first.start
        intro=text_for(pages,rectangles(pages,parent.start,end))
        # Shared diagram may extend through the first child's prompt. For a
        # later sibling only, include that prompt through the detected grid
        # edge, never the writing area. This avoids splitting/duplicating a
        # diagram or trying to crop around interleaved text.
        crossing = any(g.y0 < end[1]-10 and g.y1 > end[1]+3 and
                       20 < g.width < pages[end[0]].width*.72
                       for g in pages[end[0]].graphics)
        if n.start>=first.end and (crossing or re.search(r'\b(?:diagram|figure|shown below)\b',intro,re.I)):
            cutoff=first_prompt_end(nodes,first.key,pages)
            if crossing and first.start[0]==first.end[0] and first.end<=n.start:
                # A chart beside the first prompt can finish before the next
                # part even when no answer box follows the first prompt.
                page=pages[first.start[0]]
                if any(g.y0<first.start[1]-10 and first.start[1]+3<g.y1<first.end[1]
                       and 20<g.width<page.width*.72 for g in page.graphics):
                    end=first.end
            if cutoff and cutoff<n.start:
                pg=pages[cutoff[0]]; start=parent.start[1] if parent.start[0]==cutoff[0] else 0
                figures=[g for g in pg.graphics if 10<g.height and 12<g.width<pg.width*.72 and g.y0>=start-2 and g.y1<=cutoff[1]+2 and g.y1>first.start[1]]
                # A figure label can extend beyond vector edges; the entire
                # original prompt band is retained instead of guessing it.
                if figures or any(r.x>pg.width*.8 and first.start[1]<=r.y<cutoff[1] and len(r.text)<=10 for r in pg.rows):end=cutoff
        if parent.setup:
            for setup in parent.earlier_setups+[parent.setup]:
                out.extend(rectangles(pages,*setup))
        out.extend(rectangles(pages,parent.start,end))
    if n.setup:
        for setup in n.earlier_setups+[n.setup]:
            out.extend(rectangles(pages,*setup))
        out.sort(key=lambda r:(r['page'],r['rect'][1]))
    # Explicit backward-reference to the preceding prompt, e.g. two circles
    # defined only in part (i). Retain its printed statement, not its answer.
    own=text_for(pages,rectangles(pages,n.start,n.end))
    if not n.children and re.search(r'\b(?:same point that|same point as)\b',norm(own),re.I) and n.parent:
        siblings=nodes[n.parent].children
        idx=siblings.index(key)
        if idx:
            prev=nodes[siblings[idx-1]];end=first_prompt_end(nodes,prev.key,pages)
            if end:out.extend(rectangles(pages,prev.start,end))
    # Follow explicit same-page references through adjacent printed tasks.
    # A blank source table or graph is itself the work area for the next part.
    if not n.children and n.parent:
        siblings=nodes[n.parent].children
        idx=siblings.index(key)
        cursor=n
        while idx:
            prompt=text_for(pages,rectangles(pages,cursor.start,cursor.end))
            ref=re.search(r'\b(points|diagram|table|graph|figure) above\b',norm(prompt),re.I)
            prev=nodes[siblings[idx-1]]
            if not ref or prev.start[0]!=cursor.start[0] or prev.end!=cursor.start:
                break
            previous=text_for(pages,rectangles(pages,prev.start,prev.end))
            if not re.search(r'\b(table|diagram|graph|figure|plot|draw)\b',previous,re.I):
                break
            cursor=prev
            idx-=1
        if cursor is not n:
            out.extend(rectangles(pages,cursor.start,n.start))
    # Keep ancestors in order, never duplicate exact region references.
    unique=[]
    for r in out:
        if r not in unique:unique.append(r)
    return unique

def render_question_regions(ctx,rr):
    # Coalesce source-contiguous full-width preamble + first child so a
    # shared drawing or equation is not physically sliced across PDF pages.
    all_regions=ctx+rr; result=[]; source_map=[]
    for i,r in enumerate(all_regions):
        if result and r['page']==result[-1]['page'] and r['rect'][0]==result[-1]['rect'][0] and r['rect'][2]==result[-1]['rect'][2] and abs(r['rect'][1]-result[-1]['rect'][3])<.001:
            result[-1]['rect'][3]=r['rect'][3];source_map[-1].append(i)
        else:result.append({'page':r['page'],'rect':list(r['rect'])});source_map.append([i])
    context_count=sum(all(i<len(ctx) for i in m) for m in source_map)
    return result,context_count,source_map

def scheme_text(pages,regions):
    # Font boxes often cross a rule. Assign individual fragments by centre,
    # independent of the tallest formula in their baseline band.
    lines=[]
    for region in regions:
        page=pages[region['page']-1]
        top,bottom=[region['rect'][i]*page.height/100 for i in (1,3)]
        for row in page.rows:
            parts=[value for box,value in row.segments if top<=(box.y0+box.y1)/2<bottom
                   and region["rect"][0]<=50*(box.x0+box.x1)/page.width<region["rect"][2]]
            if parts:lines.append(' '.join(parts))
    return '\n'.join(lines)

def text_for(pages,rr):
    vals=[]
    for r in rr:
        pg=pages[r['page']-1];t,b=r['rect'][1]*pg.height/100,r['rect'][3]*pg.height/100
        if r['rect'][0]==0 and r['rect'][2]==100:
            vals.extend(x.text for x in pg.rows if t-.1<=x.y<b-.1)
        else:
            x0,x1=r['rect'][0]*pg.width/100,r['rect'][2]*pg.width/100
            for row in pg.rows:
                ss=[v for box,v in row.segments if x0<=box.x0 and box.x1<=x1 and t<=box.y0 and box.y1<=b]
                if ss:vals.append(' '.join(ss))
    return '\n'.join(vals)

def ancestor(nodes,k):
    while nodes[k].parent:k=nodes[k].parent
    return k

def members(nodes,k):
    n=nodes[k];return [k] if not n.children else [x for c in n.children for x in members(nodes,c)]

def links(qnodes,snodes,k):
    if k in snodes:
        if 'shared-cell' in snodes[k].flags:
            return k,'shared-marking-unit-candidate'
        # A parent-only scheme marking unit may legitimately cover several paper leaves.
        return k,'exact-label-candidate'
    p=qnodes[k].parent
    while p:
        if p in snodes and not snodes[p].children:return p,'shared-marking-unit-candidate'
        p=qnodes[p].parent
    return None,'unmatched'

def dependencies(nodes,pages):
    leaves=sorted((k for k,n in nodes.items() if not n.children),key=lambda k:nodes[k].start)
    out={}
    for i,k in enumerate(leaves):
        n=nodes[k];text=text_for(pages,rectangles(pages,n.start,n.end));prev=[a for a in leaves[:i] if ancestor(nodes,a)==ancestor(nodes,k)]
        clean=norm(text)
        refs=re.findall(r'(?:part|question)\s*((?:\([a-z]{1,5}\)\s*)+)',text,re.I)
        # Entire options and multipart questions already contain their
        # own prerequisites. Only disregard labels printed before the reference.
        if refs:
            local=True
            for match in re.finditer(r'(?:part|question)\s*(\([a-z]+\))',text,re.I):
                label=re.escape(match[1])
                if not re.search(r'(?im)^\s*(?:\([a-z]\)\s*)?'+label,text[:match.start()]):
                    local=False
                    break
            if local:
                continue
        graph=re.search(r'\bslope of (?:your|the) graph\b',clean,re.I)
        if graph and prev and nodes[prev[-1]].parent==n.parent:
            last=nodes[prev[-1]]
            if re.search(r'\b(?:plot|draw)\b.*\bgraph\b',norm(text_for(pages,rectangles(pages,last.start,last.end))),re.I):
                out[k]={'from':[prev[-1]],'evidence':clean[:350]}
                continue
        period=re.search(r'\bthe period of\b',clean,re.I)
        if period and (not n.parent or '=' in clean or len(re.findall(r'(?m)^\s*\([ivx]+\)',text))>=2):
            period=None
        if not (refs or DEPEND.search(clean) or period or re.search(
                r'\b(?:this test statistic|same point that|your proposed (?:design|layout|solution))\b',clean,re.I)):
            continue
        if not n.parent and (not refs or re.search(r'answer either part',clean,re.I)):
            continue
        candidates=[]
        for ref in refs:
            suffix=''.join(t.upper() for t in labels(ref));base=ancestor(nodes,k)
            possible=[base+suffix,(n.parent or base)+suffix]
            # A local Roman sibling takes precedence over a same-named
            # letter at the outer level. Never infer a different question.
            target=next((a for a in reversed(possible) if a in prev),None)
            if target:
                candidates.append(target)
            else:
                candidates=[]
                break
        candidates=list(dict.fromkeys(candidates))
        if not candidates and not refs and prev:candidates=[prev[-1]]
        out[k]={'from':candidates,'status':'candidate-dependency-needs-semantic-review','evidence':text[:350]}
    return out

def prior_material(node,dep,completed):
    """Use only previously exported paper regions, never a solution or a future part."""
    if not node.parent or not dep or node.children or len(dep['from'])!=1:
        return None
    prior=completed.get(dep['from'][0])
    if not prior or prior['parent']!=node.parent or prior['children']:
        return None
    if not re.search(r'\bpart\s*\([a-z]+\)|your proposed (?:design|layout|solution)|slope of (?:your|the) graph',norm(dep['evidence']),re.I):
        return None
    return prior


def figure_check(page,figure):
    """Certify geometric containment only for one isolated, unlabelled raster."""
    area=fitz.Rect(*[v*(page.rect.width if i%2==0 else page.rect.height)/100
                     for i,v in enumerate(figure['rect'])])
    images=[fitz.Rect(im['bbox'])*page.rotation_matrix for im in page.get_image_info()]
    images=[box for box in images if box.intersects(area)]
    if not images or any(not area.contains(box) for box in images) or len(join_image_tiles(images))!=1:
        return 'review'
    if any((fitz.Rect(w[:4])*page.rotation_matrix).intersects(area) for w in page.get_text('words')):
        return 'review'
    if any((fitz.Rect(d['rect'])*page.rotation_matrix).intersects(area) and d['type']!='f'
           for d in page.get_drawings()):
        return 'review'
    return 'contained-raster'


def explicit_result(snodes,spages,key):
    """Only capture a uniquely explicitly labelled short answer. Never guess equation endpoints."""
    if key not in snodes or snodes[key].children:return None
    n=snodes[key];rr=rectangles(spages,n.start,n.end,True);answers=[]
    # Inspect individual text cells, not flattened table rows (which merge
    # the model solution with marking notes on the same baseline).
    for r in rr:
        pg=spages[r['page']-1];t,b=r['rect'][1]*pg.height/100,r['rect'][3]*pg.height/100
        for row in pg.rows:
            if t-.1<=row.y<b-.1:
                for rect,segment in row.segments:
                    m=re.fullmatch(r'\s*(?:Final answer|Answer)\s*:\s*([^\n]{1,140})',segment,re.I)
                    if m:answers.append(m[1])
    if len(answers)!=1 or not answers[0].isascii() or re.search(r'\b(?:scale|mark|credit|accept|method|or)\b',answers[0],re.I):return None
    return {'text':answers[0].strip(),'schemeKey':key,'sourceRegions':rr,'status':'unreviewed-explicit-answer-candidate'}

def exclude_figure(regions,figure):
    """Keep reading order and original width above and below a side drawing."""
    x,top,_,bottom=figure['rect']
    result=[]
    for region in regions:
        page=region['page']
        left,start,right,end=region['rect']
        if page!=figure['page'] or start>=bottom or end<=top:
            result.append(region)
            continue
        if start<top:
            result.append({'page':page,'rect':[left,start,right,top]})
        result.append({'page':page,'rect':[left,max(start,top),min(x,right),min(end,bottom)]})
        if end>bottom:
            result.append({'page':page,'rect':[left,bottom,right,end]})
    return result


def edge_risks(pg,rect,y):
    left,right=[rect[i]*pg.width/100 for i in (0,2)]
    text=any(b.x1>left and b.x0<right and b.y0+1<y<b.y1-1
             for row in pg.rows if row.y<y<row.bottom for b,_ in row.segments)
    graphic=any(a.x1>left and a.x0<right and a.y0+3<y<a.y1-3 and
                a.height>12 and a.width>10 for a in pg.graphics)
    return text,graphic


def uniform_panel_gap(page,clip):
    """Recognise light composition panel fills and their vertical borders."""
    pix=page.get_pixmap(matrix=fitz.Matrix(3,3),clip=clip,colorspace=fitz.csGRAY,alpha=False,annots=False)
    data=pix.samples
    w=pix.width
    if w<300 or pix.height<3 or any(data[i:i+w]!=data[:w] for i in range(w,len(data),w)):
        return False
    centre=data[w//5:4*w//5]
    return min(centre)>205 and max(centre)==min(centre) and sum(v<205 for v in data[:w])<=12


def table_gap(pix):
    """Allow a horizontal ruling and narrow continuous vertical grid lines only."""
    w=pix.width
    if w<300 or pix.height<3:
        return False
    data=pix.samples
    rows=[data[i:i+w] for i in range(0,len(data),w)]
    rows=[r for r in rows if sum(v<235 for v in r)<w*.6]
    if len(rows)<2:
        return False
    ink={i for i,v in enumerate(rows[0]) if v<235}
    return (len(ink)<=30 and all(not set(range(i,i+6))<=ink for i in ink)
            and all({i for i,v in enumerate(r) if v<235}==ink for r in rows[1:]))


def boundary_warnings(pages,regions,doc=None,composition=False):
    result=set()
    for r in regions:
        pg=pages[r['page']-1]
        for pct in r['rect'][1::2]:
            text,graphic=edge_risks(pg,r['rect'],pct*pg.height/100)
            if graphic and composition and doc is not None:
                y=pct*pg.height/100
                x0,x1=[r['rect'][i]*pg.width/100 for i in (0,2)]
                if 1<y<pg.height-1 and 100<x1-x0<1200:
                    graphic=not uniform_panel_gap(doc[r['page']-1],fitz.Rect(x0,y-1,x1,y+1))
            if text and doc is not None:
                # A font descender box may extend into a verified blank gap.
                y=pct*pg.height/100
                x0,x1=[r['rect'][i]*pg.width/100 for i in (0,2)]
                if 0.6<y<pg.height-.6 and 0<x1-x0<2000:
                    clip=fitz.Rect(x0,y-.55,x1,y+.55)
                    pix=doc[r['page']-1].get_pixmap(matrix=fitz.Matrix(3,3),clip=clip,
                            colorspace=fitz.csGRAY,alpha=False,annots=False)
                    if pix.height>=3 and (min(pix.samples,default=0)>235 or table_gap(pix)):
                        text=False
            if text:result.add(f'possible-text-cut:page-{r["page"]}')
            if graphic:result.add(f'possible-graphic-cut:page-{r["page"]}')
    return sorted(result)

def read_pdf(p):
    p=Path(p);size=p.stat().st_size
    if not 0<size<=MAX_BYTES:raise ValueError('PDF too large or empty')
    b=p.read_bytes()
    if not b.startswith(b'%PDF-'):raise ValueError('Expected original PDF: '+str(p))
    return b

def identity_levels(pages):
    found=set()
    for pg in pages[:3]:
        for row in pg.rows:
            m=re.search(r'\b(Higher|Ordinary|Foundation|Common) Level\b',row.first,re.I)
            if m:found.add(m[1].lower())
    return found

def candidate_result_preview(original,target,external):
    # The standard question crop stays answer-free. Only the reviewer gets this
    # clearly labelled provisional version, and only if all external answers
    # can be traced to an isolated explicit scheme answer.
    lines=['UNVERIFIED PREREQUISITE RESULTS - REVIEW ONLY']
    for dep in external:
        lines.extend(textwrap.wrap(f"From {dep['from']}: {dep['resultCandidate']['text']}",width=84))
    with fitz.open(original) as src,fitz.open() as out:
        for i,p in enumerate(src):
            width=p.rect.width
            local=[]
            if i==0:
                for line in lines:local.extend(textwrap.wrap(line,width=max(18,int((width-20)/5.5))))
            offset=0 if not local else 14*len(local)+18
            dest=out.new_page(width=width,height=p.rect.height+offset)
            if local:
                dest.draw_rect(fitz.Rect(0,0,width,offset-4),fill=(1,.97,.86),color=(.65,.48,.1),width=.6)
                for j,line in enumerate(local):dest.insert_text((8,14+j*14),line,fontsize=9,fontname='helv',color=(.25,.17,.04))
            dest.show_pdf_page(fitz.Rect(0,offset,width,offset+p.rect.height),src,i)
        out.save(target,garbage=4,deflate=True)

def build_review(out,report):
    cards=[]
    for s in report['scopes']:
        links_html=f'<a href="{html.escape(s["questionFile"])}">Question PDF</a>'
        if s['schemeFile']:links_html+=f' · <a href="{html.escape(s["schemeFile"])}">Scheme PDF</a>'
        if pack:=s.get('practice'):
            links_html+=f'<br><a href="{html.escape(pack["questionFile"])}">{pack["mode"]} practice</a> · <a href="{html.escape(pack["schemeFile"])}">Practice scheme</a>'
        if s.get('candidateResultPreview'):links_html+=f' · <a href="{html.escape(s["candidateResultPreview"])}">Unverified prerequisite version</a>'
        for source in s.get('includedQuestionKeys',[]):
            links_html+=f' · Includes <a href="questions/{html.escape(source)}.pdf">{html.escape(source)}</a>'
        for d in s['externalDependencies']:
            if d.get('reviewFile'):links_html+=f' · <a href="{html.escape(d["reviewFile"])}">Prerequisite review {html.escape(d["from"])}</a>'
        if s.get('markingUnitMembers') and report.get('granularity')=='hierarchical':
            links_html+=' · Scale '+html.escape(', '.join(s['schemeScales']) or 'unknown')
            if len(s['markingUnitMembers'])>1:
                links_html+=' · Shared by '+html.escape(', '.join(s['markingUnitMembers']))
        links_html+='<br>Task · '+html.escape(', '.join(s.get('questionTypeEvidence',{})) or 'Unclassified')
        if 'difficultyEstimate' in s:
            estimate=s['difficultyEstimate']
            links_html+='<br>Estimated difficulty · '+html.escape(estimate['level']+' · '+estimate['reason'])
        for label,hit in s.get('topicEvidence',{}).items():
            links_html+='<br>'+html.escape(label)+' · '+html.escape(hit['source'])+' “'+html.escape(hit['phrase'])+'”'
        cards.append('<section><b>'+html.escape(s['key'])+'</b> · '+html.escape(s['schemeMatch'])+'<p>'+links_html+'</p><p>'+html.escape('; '.join(s['flags']) or 'No structural warning; visual review still required')+'</p></section>')
    (out/'review.html').write_text('<!doctype html><meta charset="utf-8"><title>StudyLC blind pilot review</title><style>body{font:16px system-ui;max-width:950px;margin:32px auto;padding:0 16px}section{border-bottom:1px solid #ccc;padding:10px 0}p{margin:8px 0}a{color:#1454a0}</style><h1>StudyLC blind extraction review</h1><p>Candidate only. Never publish or use for marking without source review. Compare each crop to the included original PDFs.</p><p><a href="originals/paper.pdf">Original question paper</a> · <a href="originals/scheme.pdf">Original marking scheme</a> · <a href="report.json">Full report</a></p><p>'+html.escape(str(report['summary']))+'</p><p>'+html.escape('; '.join(report['issues']))+'</p>'+''.join(cards),encoding='utf-8')

def run(paper_path,scheme_path,out,dpi=180,spec_path=None):
    out=Path(out).expanduser().resolve()
    if out.exists():raise ValueError('Output already exists; choose a fresh folder')
    if not 120<=dpi<=240:raise ValueError('DPI must be 120–240')
    pb,sb=read_pdf(paper_path),read_pdf(scheme_path)
    if digest(pb)==digest(sb):raise ValueError('Paper and scheme are the same PDF')
    out.parent.mkdir(parents=True,exist_ok=True);temp=Path(tempfile.mkdtemp(prefix='.blind-',dir=out.parent))
    try:
        for p in ('questions','marking-schemes','prerequisites-review-only','candidate-result-previews','originals'):(temp/p).mkdir()
        (temp/'originals/paper.pdf').write_bytes(pb);(temp/'originals/scheme.pdf').write_bytes(sb)
        spec_text='';spec_sha=None
        if spec_path:
            raw=read_pdf(spec_path);spec_sha=digest(raw);(temp/'originals/specification.pdf').write_bytes(raw)
            with fitz.open(stream=raw,filetype='pdf') as sd:spec_text=' '.join(p.get_text() for p in sd).lower()
        with fitz.open(stream=pb,filetype='pdf') as paper,fitz.open(stream=sb,filetype='pdf') as scheme:
            if len(paper)>100 or len(scheme)>200:raise ValueError('Pilot page limit exceeded')
            pp,sp=inspect(paper),inspect(scheme);comp=component(pp)
            subject=subjects.cover_subject(pp[0])
            scheme_subject=subjects.cover_subject(sp[0])
            junior = language_layouts.junior_cover(pp[0])
            language = subject in language_layouts.LANGUAGES and (
                junior or subject!='english' or 'ordinary level' in pp[0].text.casefold() or re.search(r'Paper 2\b',pp[0].text,re.I))
            if junior != language_layouts.junior_cover(sp[0]):
                raise ValueError('Exam cycles differ')
            if junior and not language and subject not in subjects.JUNIOR_COUNTS:
                raise ValueError('Unsupported Junior Cycle layout')
            whole=language or junior or subject in subjects.SUBJECTS
            if subject and scheme_subject and subject!=scheme_subject:
                raise ValueError('Paper and scheme subjects differ')
            numbered = junior or subject=='computer science' or (
                subject=='geography' and bool(re.search('Part Two',pp[0].text,re.I)))
            history=subject=="history" and not junior
            grid={}
            if whole:
                if scheme_subject!=subject:
                    raise ValueError('Cannot confirm marking scheme subject')
                section_c=subject=='biology' and bool(re.search(r'^Section C$',pp[0].text,re.M|re.I))
                if history:
                    qn,_=subjects.later_history(pp,False,Node)
                    sn,history_criteria=subjects.later_history(sp,True,Node)
                    qr=qa=list(qn)
                    sr=sa=qr if set(qn)==set(sn) else list(sn)
                    qi,si=[],[]
                elif language:
                    qn,sn=language_layouts.paired(pp,sp,subject,junior,Node)
                    qr=qa=list(qn)
                    sr=sa=list(sn)
                    qi,si=[],[]
                elif numbered:
                    if subject=='computer science' and 'Sections A & B' not in pp[0].text:
                        raise ValueError('Expected Computer Science Sections A & B')
                    qn,qr,qi,qa,_=subjects.numbered_questions(pp,subject,False,Node,junior=junior)
                    sn,sr,si,sa,_=subjects.numbered_questions(sp,subject,True,Node,junior=junior)
                elif subject=='english':
                    qn,qr,qi,qa,_=subjects.english_one(pp,False,Node)
                    sn,sr,si,sa,_=subjects.english_one(sp,True,Node)
                else:
                    if subject=='geography' and not re.search('Part One',pp[0].text,re.I):
                        raise ValueError('Expected Geography Part One')
                    qn,qr,qi,qa,_=subjects.whole_questions(pp,subject,False,Node,section_c)
                    if subject=='geography':
                        sn,grid=subjects.geography_keys(scheme,Node)
                        sr=sa=list(sn)
                        si=[]
                    else:
                        sn,sr,si,sa,_=subjects.whole_questions(sp,subject,True,Node,section_c)
                if qr!=sr or len(qr)<2:
                    raise ValueError(f'Incomplete {subject} pairing: {qr} vs {sr}')
            elif subject in (None,'mathematics'):
                qn,qr,qi,qa,_=detect(pp)
                sn,sr,si,sa,_=detect(sp,True,comp)
            else:
                raise ValueError('Unsupported layout: '+subject)
            issues=qi+si
            if any(p.scanned for p in pp+sp):issues.append('image-only-page-present: not OCRed; possible missing content')
            if not qn:raise ValueError('No supported printed question headings found; no guessed crops generated')
            if set(qr)!=set(sr):issues.append('paper-and-scheme-root-coverage-differs')
            # Warn about a likely wrong exam year; never attach a scheme when explicit identity conflicts.
            def years(pages):return set(re.findall(r'(?:Leaving Certificate(?: Examination)?|Junior Cycle(?: (?:Final )?Examination)?),?\s+(20\d\d)', ' '.join(x.text for x in pages[:3]),re.I))
            py,sy=years(pp),years(sp)
            if language:
                py,sy=map(language_layouts.cover_years,(pp[0],sp[0]))
                if len(py)!=1 or py!=sy:
                    raise ValueError('Language cover years differ or are ambiguous')
            if py and sy and not py&sy:issues.append('source-year-mismatch');sn={}
            pl,slv=identity_levels(pp),identity_levels(sp)
            if language:
                def language_levels(pg):
                    return {name for name,rx in [('higher',r'Higher Level|Ardleibhéal'),
                            ('ordinary',r'Ordinary Level|Gnáthleibhéal'),('common',r'Common Level'),
                            ('foundation',r'Foundation Level|Bonnleibhéal')] if re.search(rx,pg.text,re.I)}
                pl,slv=language_levels(pp[0]),language_levels(sp[0])
                if len(pl)!=1 or pl!=slv:
                    raise ValueError('Language cover levels differ or are ambiguous')
            if subject=='agricultural science' and not slv and any(
                re.search(r'^Higher Level Agricultural Science Marking Criteria',pg.text,re.I)
                for pg in sp[:10]
            ):
                slv={'higher'}
            if pl and slv and not pl&slv:issues.append('source-level-mismatch');sn={}
            sc=component(sp)
            if comp and sc and comp!=sc and comp not in dict(table_covers(sp)) and not any(SOLUTION.search(p.text) and any(m[1]==comp for m in SOLUTION.finditer(p.text)) for p in sp):
                issues.append('source-component-mismatch');sn={}
            if not py or not sy or not pl or not slv:issues.append('source-identity-partly-unconfirmed; verify subject, year, level and sitting')
            if whole and (not py or not sy or not pl or not slv or not sn):
                raise ValueError('Unconfirmed or conflicting exam year or level')
            if not whole and not re.search(r'\bMathematics\b',' '.join(x.text for x in pp[:3]),re.I):issues.append('unsupported-or-unconfirmed-subject-layout')
            if whole:
                if not history and not language and not numbered and subject not in ('applied mathematics','english','geography','accounting','home economics'):
                    qa=sa=subjects.aligned_parts(qn,sn,qr,pp,sp,Node,paper,scheme,engineering=subject=="engineering")
                # Applied Maths often changes scenario between consecutive Roman
                # labels. Preserve full setup until each transition is isolated.
            if subject in ('english','irish','french','german','italian','spanish') or (history and pl=={'higher'}):
                language_layouts.expand_sections(pp,sp,qn,sn,subject,junior,Node)
                qa=list(qn)
                sa=list(sn)
            criteria=subjects.performance_criteria(sp,sr) if subject=='construction studies' else {}
            if subject=='physics and chemistry':
                subjects.shared_setups(qn,pp)
            elif subject=="physics":
                subjects.shared_setups(qn,pp,physics=True)
            if history:
                criteria=history_criteria
                for child in qn.values():
                    if child.parent:
                        criteria[child.key]=criteria[child.parent]
            disciplines=topics.section_map(pp) if subject=='physics and chemistry' else {}
            dep=dependencies(qn,pp)
            scopes=[]
            prereq_files={}
            completed={}
            figure_checks={}
            for key in qa:
                n=qn[key];rr=rectangles(pp,n.start,n.end);ctx=context_for(qn,key,pp)
                figure=qn[n.parent].figure if n.parent else None
                included=prior_material(n,dep.get(key),completed) if whole else None
                # Preserve earlier printed data even without a numbered
                # reference. Never use scheme content as student context.
                if whole and n.parent and not n.children and not included:
                    siblings=qn[n.parent].children
                    position=siblings.index(key)
                    previous=completed.get(siblings[position-1]) if position else None
                    if previous and not previous['children']:
                        prompt=norm(text_for(pp,rr))
                        prev_text=norm(previous['questionText'])
                        if ((re.search(r'\breaction above\b',prompt,re.I) and '→' in prev_text)
                            or (re.search(r'\binformation above\b',prompt,re.I) and
                                re.search(r'\d.*(?:kJ|mol|kg|cm)',prev_text))
                            or (re.search(r'\bbreed A or B\b',prompt,re.I) and
                                re.search(r'breeds.*A and B',prev_text,re.I))):
                            included=previous
                figure_status=None
                if figure:
                    parent=qn[n.parent]
                    ctx=rectangles(pp,parent.start,qn[parent.children[0]].start)
                    if n.setup:
                        for setup in n.earlier_setups+[n.setup]:
                            ctx.extend(rectangles(pp,*setup))
                    # Remove only the right column beside the figure. Below it
                    # the original full-width answer spaces must remain intact.
                    for regions in (ctx,rr):
                        regions[:]=exclude_figure(regions,figure)
                    if n.parent not in figure_checks:
                        figure_checks[n.parent]=figure_check(paper[figure['page']-1],figure)
                    figure_status=figure_checks[n.parent]
                    first=qn[parent.children[0]]
                    separate=(subject in ('engineering','chemistry','physics') and
                              first.label=='(a)' and n is not first and
                              first.end[0]+1==figure['page'] and
                              first.end[1]+2>=figure['rect'][3]*pp[first.end[0]].height/100)
                    if separate:
                        figure_status='earlier-option'
                    else:
                        ctx.append(figure)
                        if figure_status=='review':
                            n.flags.append('shared-side-figure; verify labels and neighbouring text')
                if included:
                    for region in included['questionRegions']:
                        if region not in ctx:
                            ctx.append(region)
                    ctx.sort(key=lambda r:(r['page'],r['rect'][1]))
                if not rr:issues.append(f'no-crop:{key}');continue
                render_rr,render_ctx,render_map=render_question_regions(ctx,rr)
                flags=n.flags+['paper:'+f for f in boundary_warnings(pp,render_rr,paper,
                    getattr(n,'language_topic',None)=='Composing')]
                # Any retained prior sibling prompt must be visible to reviewers.
                normal_ctx=[];a=n.parent
                while a:
                    parent=qn[a]
                    if parent.setup:
                        for setup in parent.earlier_setups+[parent.setup]:
                            normal_ctx.extend(rectangles(pp,*setup))
                    normal_ctx.extend(rectangles(pp,parent.start,qn[parent.children[0]].start));a=parent.parent
                if n.setup:
                    for setup in n.earlier_setups+[n.setup]:
                        normal_ctx.extend(rectangles(pp,*setup))
                if included:
                    normal_ctx.extend(included['questionRegions'])
                if not figure and any(r not in normal_ctx for r in ctx):flags.append('shared-context-includes-prior-prompt; verify relevance and completeness')
                qfile=f'questions/{key}.pdf';ql=export_pdf(paper,render_rr,temp/qfile,dpi,render_ctx)
                for layout in ql:layout['sourceRegionIndices']=render_map[layout['regionIndex']]

                sk,match=links(qn,sn,key);srr=[];sfile=None;sl=[]
                if sk:
                    if sk in grid:
                        srr=grid[sk]
                    elif whole:
                        srr=rectangles(sp,sn[sk].start,sn[sk].end,True)
                    else:
                        srr=scheme_regions(sn,sk,sp)
                    if n.parent and getattr(n,'language_topic',None) in ('Composing','Single text','Comparative study'):
                        group=sn[n.parent]
                        srr.extend(rectangles(sp,group.start,sn[group.children[0]].start,True))
                    for pi in criteria.get(sk,[]):
                        srr.extend(rectangles(sp,(pi,0),(pi,sp[pi].bottom),True))
                    if criteria and n.parent and not history:
                        flags.append('see whole question for complete performance criteria')
                    if srr:
                        sfile=f'marking-schemes/{key}.pdf';sl=export_pdf(scheme,srr,temp/sfile,dpi)
                        flags+=['scheme:'+f for f in boundary_warnings(sp,srr,scheme)]
                    else:match='unmatched-empty-range'
                extracted_scheme=scheme_text(sp,srr)
                scales=printed_scales(extracted_scheme)
                # Some printed scales give only the credit progression. Retain
                # its explicit maximum without inventing a missing scale code.
                for progression in re.findall(r'\bScale\s*\((0(?:\s*,\s*\d+){2,})\)',extracted_scheme,re.I):
                    steps=[int(v) for v in progression.split(',')]
                    if steps==sorted(set(steps)):
                        scales.append(str(steps[-1])+'?')
                        flags.append('printed-scale-code-missing; verify credit progression')
                if not whole and sfile and not n.children and len(scales)!=1:
                    flags.append('verify-marking-scale-count:'+str(len(scales)))
                if not sfile:flags.append('scheme-unmatched')
                if match.startswith('shared'):flags.append('shared-marking-unit; do not sum marks or reveal sibling solutions')
                # Preserve the source's question text for later semantic classification, not the scheme.
                text=text_for(pp,rr)
                context_text=text_for(pp,ctx)
                discipline=disciplines.get(qn[ancestor(qn,key)].start[0],subject)
                evidence=topics.classify(discipline,text,context_text) if whole else {}
                if language or (subject=='english' and hasattr(n,'language_topic')):
                    evidence={n.language_topic:dict(source='section',phrase=n.language_topic)}
                if history:
                    evidence={n.history_topic:dict(source='section',phrase=n.history_topic)}
                topic_candidates=list(evidence) if whole else [
                    t for t,rx in TOPICS.items() if re.search(rx,context_text+'\\n'+text,re.I)]
                if whole and not language and not n.parent and not n.children:
                    flags.append('whole-question-only; no unambiguous paired part sequence')
                if junior and subject=='geography':
                    flags.append('check-source-booklet')
                if subject=='geography' and re.search(r'ordnance survey|1:50[, ]?000|aerial photograph',text,re.I):
                    flags.append('check-external-map-or-photograph')
                if not topic_candidates:flags.append('topic-classification-pending')
                selected=set(members(qn,key));external=[]
                for leaf in members(qn,key):
                    if leaf not in dep:continue
                    ds=dep[leaf]; refs=ds['from']
                    if not refs:external.append({'for':leaf,'from':None,'status':'unresolved-reference'});continue
                    for prior in refs:
                        if prior in selected:continue
                        s_key,s_match=links(qn,sn,prior);entry={'for':leaf,'from':prior,'status':'needs-review','evidence':ds['evidence'],'resultCandidate':None,'reviewFile':None}
                        # A shared scheme could expose the current answer. Never export it as a prerequisite.
                        if not whole and s_key==prior and not sn[s_key].children and s_match=='exact-label-candidate':
                            entry['resultCandidate']=explicit_result(sn,sp,s_key)
                            if prior not in prereq_files:
                                pr=rectangles(sp,sn[prior].start,sn[prior].end,True)
                                if pr:
                                    fname=f'prerequisites-review-only/{prior}.pdf';export_pdf(scheme,pr,temp/fname,dpi);prereq_files[prior]=fname
                            entry['reviewFile']=prereq_files.get(prior)
                        if included and included['key']==entry['from']:
                            entry['paperPromptIncluded']=True
                        external.append(entry)
                if external:
                    flags.append('standalone-prerequisite-needs-review; no unverified answer inserted')
                if CONTEXT_REF.search(text) and not included:flags.append('reference-to-shared-figure-or-passage; verify context completeness')
                preview=None
                if external and all(d.get('resultCandidate') for d in external):
                    preview=f'candidate-result-previews/{key}.pdf';candidate_result_preview(temp/qfile,temp/preview,external)
                scopes.append({'key':key,'printedLabel':n.label,'parent':n.parent,'children':n.children,'members':members(qn,key),'level':'group' if n.children else 'leaf','questionFile':qfile,'questionPdfSha256':digest((temp/qfile).read_bytes()),'questionRegions':rr,'contextRegions':ctx,'questionRenderRegions':render_rr,'questionLayout':ql,'questionText':text,'questionTypeEvidence':response_types(text,context_text),'contextText':context_text,'schemeText':extracted_scheme,'candidateResultPreview':preview,'schemeKey':sk,'schemeFile':sfile,'schemePdfSha256':digest((temp/sfile).read_bytes()) if sfile else None,'schemeMatch':match,'schemeScales':scales,'schemeRegions':srr,'schemeLayout':sl,'topicCandidates':topic_candidates,'topicEvidence':evidence,'topicSubject':discipline,'specificationLiteralMatches':[t for t in topic_candidates if spec_text and t.lower() in spec_text],'externalDependencies':external,'flags':sorted(set(flags)),'reviewStatus':'candidate-only'})
                if n.parent and hasattr(n,'language_topic'):
                    scopes[-1]['pairedPrintedLabel']=sn[key].label
                completed[key]=scopes[-1]
                scopes[-1]['figureCheck']=figure_status
                scopes[-1]['includedQuestionKeys']=[included['key']] if included else []
                scopes[-1]['difficultyEstimate']=estimate_difficulty(scopes[-1])
            # Count physical marking cells once even when siblings share a PDF region.
            cells={}
            for scope in scopes:
                if scope['level']=='leaf' and scope['schemeFile']:
                    region=json.dumps(scope['schemeRegions'])
                    cells.setdefault(region,[]).append(scope)
            for cell in cells.values():
                for scope in cell:
                    scope['markingUnitMembers']=[other['key'] for other in cell]
            report={'formatVersion':1,'engine':'blind-structured-0.7','topicVersion':topics.VERSION,'subject':subject,'granularity':'aligned-parts' if whole else 'hierarchical','sourceOnly':True,'publicationApproved':False,'automaticMarkingReady':False,'paperSha256':digest(pb),'schemeSha256':digest(sb),'specificationSha256':spec_sha,'paperPages':len(paper),'schemePages':len(scheme),'paperComponent':comp,'issues':issues,'rootKeys':qr,'schemeRootKeys':sr,'schemeUnmatchedKeys':[k for k in sa if k not in {s['schemeKey'] for s in scopes}],'generalSchemePages':list(range((next((page+1 for c,page in table_covers(sp) if c==comp),1)),sn[sr[0]].start[0]+1)) if sn and sr and not whole else [],'summary':{'markingUnits':len(cells),'sharedUnits':sum(len(c)>1 for c in cells.values()),'rootQuestions':len(qr),'leafQuestions':sum(s['level']=='leaf' for s in scopes),'groupQuestions':sum(s['level']=='group' for s in scopes),'questionPDFs':len(scopes),'schemePDFs':sum(bool(s['schemeFile']) for s in scopes),'dependencyScopes':sum(bool(s['externalDependencies']) for s in scopes),'candidateResultPreviews':sum(bool(s['candidateResultPreview']) for s in scopes),'flaggedScopes':sum(bool(s['flags']) for s in scopes)},'scopes':scopes}
            standalone.generate(temp,report)
            (temp/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');build_review(temp,report)
        # Bundle exact sources so the reviewer can compare coverage rather than infer it from output.
        with zipfile.ZipFile(temp/'review.zip','w',zipfile.ZIP_DEFLATED) as z:
            for p in sorted(temp.rglob('*')):
                if p.is_file() and p.name!='review.zip':z.write(p,p.relative_to(temp).as_posix())
        if out.exists():raise ValueError('Output appeared during extraction')
        os.rename(temp,out);return report
    finally:
        if temp.exists():shutil.rmtree(temp)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--paper',required=True,type=Path);p.add_argument('--scheme',required=True,type=Path);p.add_argument('--spec',type=Path);p.add_argument('--out',required=True,type=Path);p.add_argument('--dpi',type=int,default=180);a=p.parse_args()
    try:
        r=run(a.paper,a.scheme,a.out,a.dpi,a.spec);print(json.dumps(r['summary'],indent=2));print('Review issues:', '; '.join(r['issues']) or 'no global structural warning');print('Candidate crops only. Open',a.out/'review.html');print('Upload',a.out/'review.zip','for source comparison.')
    except (ValueError,OSError,RuntimeError) as e:print('Blocked:',e);return 1
    return 0
if __name__=='__main__':raise SystemExit(main())
