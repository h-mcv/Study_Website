"""Printed section and question boundaries for language papers and combined schemes."""
import re

LANGUAGES=('french','german','italian','spanish','irish','english')
END=r'^(?:Appendix\b|Aguisín\b|Acknowledgements|Admhálacha|Do not write on this page|Ná scríobh ar an leathanach|Níl (?:aon )?ábhar scrúdaithe|Leathanach Bán|Tig leat an leathanach|Is ceadmhach an leathanach|Spás le haghaidh|Leathanach breise|This is space for extra work|Additional writing space|Optional additional page|\.?\s*Copyright notice|Socruithe Réasúnta)'
QUESTION=r'^(?:Q(?:uestion|ustion)?\.?\s*|Ceist\s+)(\d{1,2})\b'


def junior_cover(page):
    return bool(re.search(r'Junior Cycle|Sraith Shóisearach|Sraithe Sóisearaí',page.text,re.I))


def language_cover(page):
    for line in page.text.splitlines():
        if re.fullmatch(r'Gaeilge\s*(?:T2|\(Bonnleibhéal\))?',line,re.I):
            return 'irish'
        m=re.match(r'^(?:(?:Fraincis|Gearmáinis|Iodáilis)\s+)?(French|German|Spanish|Italian|English)\b',line,re.I)
        if m and (m[1].lower()!='english' or re.search(r'Paper [12]$',line,re.I)):
            return m[1].lower()
    return None


def find(pages,rx,start=1):
    for i in range(start,len(pages)):
        for row in pages[i].rows:
            if re.search(rx,row.text,re.I):
                return i,row
    raise ValueError('Missing language heading '+rx[:55])


def series(pages,patterns,stop,start=1,required=False):
    markers=[]
    for rx in patterns:
        i,row=find(pages,rx,start)
        markers.append((i,row))
        start=i+1
    end=next((i for i in range(start,len(pages)) if re.search(stop,pages[i].text,re.I)),len(pages))
    if required and end==len(pages):
        raise ValueError('Missing end of marking section')
    return markers,end


def junior_sections(pages,subject,scheme):
    marks=[]
    for i,p in enumerate(pages):
        if i< (3 if scheme else 2):
            continue
        if marks and re.match(r'^(?:Appendix|Aguisín|Acknowledgements|Admhálacha|Do not write|Ná scríobh)',p.text,re.I):
            break
        headings=[(m[1].upper(),r) for r in p.rows if (m:=re.match(r'^(?:Section|Roinn)\s+([A-D])\b',r.text,re.I))]
        if len(headings)>1:
            continue
        if not headings and scheme and subject=='german' and not marks:
            headings=[('A',r) for r in p.rows if re.match(r'^Question 1\b',r.text)]
        if headings:
            letter,row=headings[0]
            if letter!=chr(65+len(marks)):
                raise ValueError('Junior language section order')
            marks.append((i,row))
    expected={'english':(3,4),'irish':(2,)}.get(subject,(3,))
    if len(marks) not in expected:
        raise ValueError('Incomplete Junior language sections')
    end=next((i for i in range(marks[-1][0]+1,len(pages)) if re.match(
        END.replace('Additional writing space|','')+(r'|^(?:Question|Frage) 1\b' if scheme and subject=='german' else ''),pages[i].text.replace('Ɵ','ti'),re.I)),len(pages))
    return marks,end


def layouts(pp,sp,subject,junior):
    cover=pp[0].text
    if junior:
        paper=junior_sections(pp,subject,False)
        scheme=junior_sections(sp,subject,True)
        labels=[r.text for _,r in paper[0]] if subject=='english' else (
            ['Listening','Reading and writing'] if subject=='irish' else ['Listening','Reading','Writing'])
        return paper,scheme,labels
    if subject=='english' and re.search(r'Paper 1\b',cover,re.I):
        pats=[rf'^TEXT {i}(?:$|\s*[-–—])' for i in ('(?:1|I)',2,3)]+[r'^SECTION II.*COMPOSING']
        return (series(pp,pats,END+r'|^There is no examination'),
                series(sp,pats,r'^Paper (?:Two|II|2)\b',required=True),
                ['Comprehending']*3+['Composing'])
    listening=bool(re.search(r'Listening Comprehension|Triail Chluastuisceana',cover,re.I))
    if subject=='english':
        pats=[r'^SECTION (?:1|I)\b.*SINGLE TEXT',r'^SECTION (?:2|II)\b.*COMPARATIVE',r'^SECTION (?:3|III)\b.*POETRY']
        start=find(sp,r'^PAPER 2$')[0]
        return series(pp,pats,END),series(sp,pats,END,start,True),['Single text','Comparative study','Poetry']
    if subject=='irish':
        if 'bonnleibhéal' in cover.casefold():
            pats=[r'^Cuid I\b',r'^Cuid [Il]{2}:? Roinn I\b',r'^Cuid [Il]{2}:? Roinn II\b']
            return (series(pp,pats,END),series(sp,pats,r'^Scéim Mharcála Mhodhnaithe',required=True),
                    ['Listening','Reading','Writing'])
        if re.search(r'Páipéar 1\b',cover,re.I):
            pats=[r'^Cuid I\b',r'^Cuid II\b']
            return (series(pp,pats,END+r'|^Ceist Tosaigh'),
                    series(sp,pats,r'^Páipéar (?:2|II)',required=True),['Listening','Composition'])
        if re.search(r'Páipéar (?:2|II)\b',cover,re.I):
            pats=[rf'^Ceist {i}\b' for i in range(1,5)]
            return (series(pp,pats,END),series(sp,pats,END,find(sp,r'^Páipéar (?:2|II)')[0]),
                    ['Reading','Prose','Poetry','Additional literature'])
        raise ValueError('Unsupported Irish component')
    if subject=='german':
        if listening:
            pats=[rf'^(?:Cuid .+ )?{part} Part\b' for part in ('First','Second','Third','Fourth')]
            return (series(pp,pats,END),series(sp,[r'^Listening Comprehension Test']+pats[1:],
                    r'^Teil 1|^Appendix',required=True),['Listening']*4)
        pats=[r'^TEXT I\b.*LESEVERSTÄNDNIS',r'^TEXT II\b.*LESEVERSTÄNDNIS',r'^SCHRIFTLICHE PRODUKTION']
        return (series(pp,pats,END),series(sp,pats,r'^Listening Comprehension',required=True),
                ['Reading and grammar','Reading and response','Writing'])
    if subject=='italian' and re.search(r'^ROINN A .*SECTION A READ',pp[1].text,re.I|re.M):
        pats=[rf'^ROINN {letter} .*SECTION {letter}\b' for letter in 'ABC']
        keys=[r'^Section A Reading',r'^Section B (?:Unseen )?Literary',r'^Section C Writing']
        return series(pp,pats,END),series(sp,keys,r'^Appendix',required=True),['Reading','Literature','Writing']
    if listening and subject in ('french','italian'):
        letters='ABCDE' if subject=='french' else 'AB'
        pats=[rf'^(?:ROINN {x} )?SECTION {x}\b' for x in letters]
        if subject=='french' and 'Ordinary Level' in cover:
            i,row=find(sp,r'^Listening Comprehension')
            markers=[(i,row)]
            for pattern in pats[1:]:
                i,row=find(sp,pattern,i)
                markers.append((i,row))
            stop=find(sp,r'^Appendix',i+1)[0]
            return series(pp,pats,END),(markers,stop),['Listening']*5
        return (series(pp,pats,END),series(sp,[r'^Listening Comprehension (?:Test|\()']+pats[1:],
                r'^Appendix|^SECTION A READING',required=True),['Listening']*len(pats))
    if subject=='french':
        pats=[r'^Section A\s*:?\s*Compr.hension',r'^Section B(?:$|\b.*(?:Production|Expression))']
        return (series(pp,pats,END),series(sp,pats,r'^Listening Comprehension',required=True),['Reading','Writing'])
    if subject=='spanish':
        pats=[rf'^Section {c}\b' for c in 'ABC']
        return (series(pp,pats,END,3),series(sp,pats,r'^Listening Comprehension',required=True),
                ['Reading','Reading and response','Writing'])
    raise ValueError('Unsupported language layout')


def paired(pp,sp,subject,junior,node_type):
    paper,scheme,labels=layouts(pp,sp,subject,junior)
    if len(paper[0])!=len(labels) or len(scheme[0])!=len(labels):
        raise ValueError('Language section counts differ')
    qn,sn={},{}
    for j,label in enumerate(labels):
        def span(pages,layout):
            starts,end=layout
            i,row=starts[j]
            last=(starts[j+1][0] if j+1<len(starts) else end)-1
            top=max(0,row.y-5)
            previous=max((r.bottom for r in pages[i].rows if r.y<row.y),default=0)
            for box in pages[i].graphics:
                if (box.width>60 and box.height>12 and row.y-22<box.y0<top<box.y1
                        and box.y0>previous+1):
                    top=box.y0-1
            if last<i:
                following=starts[j+1][1]
                if following.y<=row.y+10:
                    raise ValueError('Ambiguous shared-page boundary')
                return (i,top),(i,following.y-5),row
            while last>i and (not pages[last].text.strip() or re.match(
                    r'Additional writing space|Optional additional page|Scrúdú na hArdteistiméireachta|Spás le haghaidh',pages[last].text,re.I)):
                last-=1
            return (i,top),(last,pages[last].bottom),row
        q,s=span(pp,paper),span(sp,scheme)
        def tasks(pages,section):
            return [(int(m[1]),(i,max(0,r.y-4)),r) for i in range(section[0][0],section[1][0]+1)
                    for r in pages[i].rows if r.x<pages[i].width*.25 and (i,r.y)>=section[0]
                    and (m:=re.match(QUESTION,r.text,re.I))]
        qt,st=tasks(pp,q),tasks(sp,s)
        numbers=[n for n,_,_ in qt]
        split=(junior and subject!='english' and len(numbers)>1 and
               numbers==[n for n,_,_ in st] and numbers==list(range(numbers[0],numbers[0]+len(numbers))))
        for k in range(len(numbers) if split else 1):
            key=f'Q{j+1}'+(chr(65+k) if split else '')
            for pages,nodes,section,tasks_list in [(pp,qn,q,qt),(sp,sn,s,st)]:
                start,end,row=section
                if split:
                    _,pos,row=tasks_list[k]
                    if k:
                        start=pos
                    if pages is sp and subject=='french':
                        borders=[g.y0-1 for g in pages[pos[0]].graphics if g.width>18 and
                                 12<g.height<65 and row.y-20<g.y0<start[1]<g.y1]
                        if borders and start[0]==pos[0]:
                            start=(start[0],min(borders))
                    if k+1<len(tasks_list):
                        end=tasks_list[k+1][1]
                        if end[0]>start[0] and not any(r.y<end[1] for r in pages[end[0]].rows):
                            end=(end[0]-1,pages[end[0]-1].bottom)
                if split and k:
                    prev=nodes[f'Q{j+1}'+chr(64+k)]
                    if prev.end[0]==start[0]:
                        prev.end=start
                nodes[key]=node_type(key,None,start,end,label=row.text)
            qn[key].language_topic=label
            if label=='Listening':
                qn[key].flags.append('requires-listening-audio')
            if not split:
                qn[key].flags.append('intact-language-section')
    return qn,sn


def cover_years(page):
    # The sample birth date is unrelated to the sitting.
    codes=re.findall(r'\b(20\d\d)[JL]\d{3}',page.text,re.I)
    headings=re.findall(r'(?:Leaving Certificate(?: Examination)?|Junior Cycle(?: (?:Final )?Examination)?|'
                        r'Sraith Shóisearach|Sraithe Sóisearaí|Ardteistiméireachta?),?\s+(20\d\d)\b',
                        page.text,re.I)
    return set(codes+headings)


def section_rows(pages,node):
    return [r for i in range(node.start[0],node.end[0]+1) for r in pages[i].rows
            if node.start<=(i,r.y)<node.end]


def paired_tasks(subject,junior,topic):
    """Match printed labels on both sources, never pair by count alone."""
    if subject=='irish' and topic in ('Reading','Listening'):
        # Foundation papers number each independent task with Ceist.
        if topic=='Listening':
            return r'^Ceist ([1-8])\b(?!\s*\([b-z]\))',r'^Ceist ([1-8])\b',list('12345678')
    if subject=='german' and topic=='Listening' and not junior:
        return r'^([1-9])\.\s+\S',r'^([1-9])\.\s*\(\d+\s*marks?',None
    if subject in ('french','italian') and topic=='Listening' and not junior:
        return (r'^([1-9])\.\s+(?!\([b-z]\))\S',r'^([1-9])(?:\.(?:$|\s*\(a\)|\s+[A-Z])|\s+\(a\))',None)
    if subject=='italian' and topic=='Reading':
        return (r'^([1-5])\.\s*(?:\(a\)|Riferendovi|Freagair)',
                r'^([1-5])\.\s*(?:\(a\)|One of|20 marks)',list('12345'))
    if subject=='spanish' and topic=='Reading and response':
        return (r'^([1-5])\.\s*(?:Escribe|Write|Busca|As a partial)',
                r'^(?:Q\.\s*|Section B:\s*Question )([1-5])\b',list('12345'))
    if subject=='english' and topic=='Comparative study':
        pattern=r'^([ABC]) (?:Literary Genre|Cultural Context|General Vision|Theme or Issue)'
        return pattern,pattern,list('ABC')
    if subject=='english' and topic=='Single text':
        pattern=r'^([A-H]) [A-Z].{3,}'
        return pattern,pattern,None
    if subject=='history':
        return r'^([1-4])\.\s',r'^([1-4])\.\s',list('1234')
    if subject=='irish' and topic=='Additional literature':
        return r'^4([A-F])\.?\s',r'^4([A-F])\.?\s',list('ABCDEF')
    if subject=='french' and topic=='Writing':
        return r'^Question ([1-3])\b',r'^Question ([1-3])\b',list('123')
    if subject=='german' and topic in ('Reading and grammar','Reading and response'):
        pattern=r'^TEXT (I{1,2}):?\s*(?:LESEVERSTÄNDNIS|ANGEWANDTE GRAMMATIK|ÄU(?:SS|ß)ERUNG ZUM THEMA)'
        return pattern,pattern,list('AB')
    if junior and subject=='english':
        pattern=r'^Question (\d+)\s*\(\d+\s*marks?\)'
        return pattern,pattern,None
    if subject=='english':
        if topic=='Composing':
            return r'^([1-7])\.\s',r'^(?:COMPOSING )?([1-7])(?:$|\.\s)',list('1234567')
        if topic=='Comprehending':
            pattern=r'^QUESTION ([AB])\s*[–—:-]?\s*\(?(?:40|50)\s*marks?'
            return pattern,pattern,list('AB')
        if topic=='Poetry':
            pattern=r'^([AB])\s*[-–.]?\s*(?:UNSEEN POEM|PRESCRIBED POETRY)'
            return pattern,pattern,list('AB')
    if subject=='irish':
        if topic in ('Prose','Poetry'):
            pattern=r'^[23]([AB])\.?\s*(?:Prós|Filíocht)'
            return pattern,pattern,list('AB')
        if topic=='Reading':
            return r'^([AB])\s*[-–:]\s*50 marc',r'^LÉAMHTHUISCINT ([AB])\b',list('AB')
    if subject=='french' and topic=='Reading':
        return r'^[CQ]\.\s*([1-4])\b',r'^Q[.,]\s*([1-4])\s*\(?(?:40|60) marks',None


def matches(rows,pattern,composition=False):
    found=[]
    for row in rows:
        hit=re.match(pattern,row.text,re.I)
        if hit:
            label=hit[1].upper()
            if composition and found and label==found[-1][0]:
                continue
            found.append((label,row,hit[0].strip()))
    return found


def task_start(pages,row):
    pg=pages[row.page]
    top=row.y-4
    previous=max((r.bottom for r in pg.rows if r.y<row.y),default=0)
    if previous>top and previous<row.y:
        top=(previous+row.y)/2
    for box in pg.graphics:
        if box.width>80 and previous+1<box.y0<top<box.y1 and row.y-box.y0<20:
            top=box.y0-1
    return row.page,max(0,top)


def task_end(pages,start,end):
    if end[0]>start[0] and not any(r.y<end[1] for r in pages[end[0]].rows):
        end=(end[0]-1,pages[end[0]-1].bottom)
    while end[0]>start[0] and (not pages[end[0]].text or re.match(
            r'Additional writing space|Optional Rough Work',pages[end[0]].text,re.I)):
        end=(end[0]-1,pages[end[0]-1].bottom)
    return end


def expand_sections(pp,sp,qn,sn,subject,junior,node_type):
    """Keep the original group ID and add independently paired tasks beneath it."""
    for key in list(qn):
        parent=qn[key]
        if parent.children or key not in sn:
            continue
        topic=getattr(parent,'language_topic','Composing' if key=='Q4' else 'Comprehending')
        if subject=='history' and not key.startswith(('Q2','Q3')):
            continue
        patterns=paired_tasks(subject,junior,topic)
        if subject=='irish' and topic=='Reading' and 'bonnleibhéal' in pp[0].text.casefold():
            patterns=(r'^Ceist ([123])\b',r'^Ceist ([123])\b',list('123'))
        if not patterns:
            continue
        qp,mp,expected=patterns
        qr=section_rows(pp,parent)
        if junior and any(re.search(r'\b(?:same (?:play|novel|text)|your answer to|in Question \d+)',r.text,re.I) for r in qr):
            continue
        questions=matches(qr,qp)
        sr=section_rows(sp,sn[key])
        if subject=='french' and topic=='Listening' and key=='Q1':
            # General marking instructions have their own numbered list.
            starts=[i for i,row in enumerate(sr) if re.match(r'^Section A\b',row.text,re.I)]
            if len(starts)!=1:
                continue
            sr=sr[starts[0]+1:]
        answers=matches(sr,mp,topic=='Composing')
        if topic=='Listening' and (not questions or questions[0][0]!='1'):
            continue
        if topic=='Single text':
            # Match title as well as letter. References in the body can
            # start with the article A, so require a unique heading pair.
            def title(marker):
                return re.sub('[^a-z]','',marker[2].lower())[:12]
            questions=[m for m in questions if m[2][2:6].isupper()]
            common={title(m) for m in questions} & {title(m) for m in answers}
            questions=[m for m in questions if title(m) in common]
            answers=[m for m in answers if title(m) in common]
            if list(map(title,questions))!=list(map(title,answers)):
                continue
            expected=list('ABCDEFG') if 'ordinary level' in pp[0].text.casefold() else list('ABCDE')
        if topic=='Comparative study' and [m[2].lower() for m in questions]!=[m[2].lower() for m in answers]:
            continue
        if subject=='german' and topic!='Listening':
            # Both tasks use the same passage. Start the first crop below it
            # so the context renderer supplies that passage to both siblings.
            headings=['LESEVERSTÄNDNIS','ANGEWANDTE GRAMMATIK' if key=='Q1' else 'ÄUSSERUNG ZUM THEMA']
            if (key=='Q2' and [x[0] for x in questions]==['II','II']
                    and [x[0] for x in answers]==['II','I']):
                parent.flags.append('response-heading-mismatch')
            if any(len(group)!=2 or any(num!={'Q1':'I','Q2':'II'}.get(key)
                    or not label.upper().endswith(headings[i]) for i,(num,_,label) in enumerate(group))
                    for group in (questions,answers)):
                continue
            prompts=matches(qr,r'^(1)\.\s*\(a\)')
            if len(prompts)!=1 or any(re.match(r'^TEXT III\b',r.text,re.I) for r in qr):
                continue
            if qr.index(prompts[0][1])>=qr.index(questions[1][1]):
                continue
            questions[0]=prompts[0]
            for group in (questions,answers):
                group[:]=[(letter,row,label) for letter,(_,row,label) in zip('AB',group)]
        labels=[x[0] for x in questions]
        if len(labels)<2 or labels!=[x[0] for x in answers] or len(set(labels))!=len(labels):
            continue
        if expected and labels!=expected:
            continue
        if not expected and [int(x) for x in labels]!=list(range(int(labels[0]),int(labels[0])+len(labels))):
            continue
        if topic=='Composing' and not all(qn[k].children for k in ('Q1','Q2','Q3')):
            continue
        for pages,nodes,markers in [(pp,qn,questions),(sp,sn,answers)]:
            group=nodes[key]
            starts=[max(group.start,task_start(pages,row)) for _,row,_ in markers]
            for i,(_,row,printed) in enumerate(markers):
                start=starts[i]
                end=task_end(pages,start,starts[i+1]) if i+1<len(starts) else group.end
                sub=key+chr(65+i)
                child=node_type(sub,key,start,end,label=printed)
                if subject=='history':
                    child.history_topic=parent.history_topic
                else:
                    child.language_topic=topic
                    if topic=='Listening':
                        child.flags.append('requires-listening-audio')
                group.children.append(sub)
                nodes[sub]=child
                if pages is pp and topic=='Composing':
                    prompt=' '.join(r.text for r in section_rows(pp,child))
                    for ref in sorted(set(re.findall(r'\btext ([123])\b',prompt,re.I))):
                        passage=qn['Q'+ref]
                        if child.setup:
                            child.earlier_setups.append(child.setup)
                        child.setup=(passage.start,qn[passage.children[0]].start)
        parent.flags=[f for f in parent.flags if f!='intact-language-section']
