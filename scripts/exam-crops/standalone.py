"""Question-only practice copies and matching keys. The original crops stay intact."""
import hashlib
from pathlib import Path
import re

import fitz


def plan(scope, by_key):
    """Only use explicit, earlier siblings with isolated solutions."""
    deps=scope['externalDependencies']
    if scope['children'] or len(deps)!=1 or not scope['parent']:
        return None
    dep=deps[0]
    prior=by_key.get(dep['from'])
    parent=by_key.get(scope['parent'])
    if not prior or not parent or prior['parent']!=scope['parent'] or prior['children']:
        return None
    siblings=parent['children']
    if prior['key'] not in siblings or scope['key'] not in siblings or siblings.index(prior['key'])>=siblings.index(scope['key']):
        return None
    for part in (prior,scope):
        if (part['schemeMatch']!='exact-label-candidate' or not part['schemeFile']
                or len(part.get('markingUnitMembers',[]))>1
                or any('cut:' in f or f.startswith('alternative-options') for f in part['flags'])):
            return None
    text=' '.join(scope['questionText'].split())
    if re.search(r'\bhence or otherwise,? balance\b',text,re.I) and '→' in text:
        return 'Independent','Balance the printed equation using any valid method.'
    if re.search(r'or of any other named',text,re.I) and re.search(r'vitamin|organism|species',text,re.I):
        return 'Independent','Use the alternative in the question and name your own example.'
    if not dep.get('paperPromptIncluded') or prior['key'] not in scope['includedQuestionKeys']:
        return None
    if not all(r in scope['contextRegions'] for r in prior['questionRegions']):
        return None
    if re.search(r'\bexplain the underlined term\b',text,re.I):
        return 'Reference','Use the printed wording. You do not need to answer the earlier part.'
    if not all(r in scope['contextRegions'] for r in prior['contextRegions']) or prior['externalDependencies']:
        return None
    if re.search(r'\b(?:equipment|bull|sheep|breeds?) [A-Z]\b',text) and re.search(r'\bA\s+B\b',prior['questionText']):
        return 'Reference','Use the labelled pictures. You do not need to answer the earlier part.'
    return 'Paired','Complete the first task, then use your work for the second.'


def compose(root, parts, field, target, instructions):
    """Rebuild from raster crops only, at original scale. No scheme input on question path."""
    folder='questions' if field=='question' else 'marking-schemes'
    with fitz.open() as out:
        for part in parts:
            key=part['key']
            if not re.fullmatch(r'Q[0-9]+[A-Z]*',key) or part[field+'File']!=f'{folder}/{key}.pdf':
                raise ValueError('Invalid source crop')
            path=root/part[field+'File']
            if not path.resolve().is_relative_to(root.resolve()) or path.is_symlink():
                raise ValueError('Unsafe source path')
            data=path.read_bytes()
            if hashlib.sha256(data).hexdigest()!=part[field+'PdfSha256']:
                raise ValueError('Source crop changed')
            with fitz.open(stream=data,filetype='pdf') as src:
                for i,p in enumerate(src):
                    if p.get_text().strip() or not p.get_images():
                        raise ValueError('Expected raster crop')
                    header=60 if i==0 else 0
                    dest=out.new_page(width=max(540,p.rect.width),height=p.rect.height+header)
                    if header:
                        dest.insert_text((16,21),instructions[0] if field=='question' else 'Marking scheme  /  '+' + '.join(part['markingUnitMembers']),
                                         fontname='hebo',fontsize=12,color=(.04,.22,.33))
                        dest.insert_text((16,41),instructions[1] if field=='question' else 'Use only the printed marking criteria below.',
                                         fontsize=10)
                    dest.show_pdf_page(p.rect+(0,header,0,header),src,i)
        target.parent.mkdir(exist_ok=True,parents=True)
        out.save(target,garbage=4,deflate=True)
    return hashlib.sha256(target.read_bytes()).hexdigest()


def maths_chain(scope, by_key):
    """Follow strictly earlier adjacent tasks. Each shared cell must be complete."""
    if not scope['parent'] or scope['children']:
        return None
    siblings=by_key[scope['parent']]['children']
    chain=[scope]
    while chain[0]['externalDependencies']:
        current=chain[0]
        deps=current['externalDependencies']
        i=siblings.index(current['key'])
        if not i or len(deps)!=1 or deps[0]['from']!=siblings[i-1]:
            return None
        prior=by_key[siblings[i-1]]
        if prior['children'] or prior['parent']!=scope['parent']:
            return None
        chain.insert(0,prior)
    return chain


def marking_cells(tasks):
    """A scheme fragment is safe only when every task using it is present."""
    cells=[]
    for part in tasks:
        if not part['schemeFile'] or any('cut:' in f or f.startswith('alternative-options') for f in part['flags']):
            return None
        members={t['key'] for t in tasks if t['schemeRegions']==part['schemeRegions']}
        if not part['schemeRegions'] or set(part.get('markingUnitMembers',[]))!=members:
            return None
        if part['schemeMatch']=='shared-marking-unit-candidate':
            if len(members)<2:
                return None
        elif part['schemeMatch']!='exact-label-candidate':
            return None
        if part['key']==next(t['key'] for t in tasks if t['key'] in members):
            cells.append(part)
    return cells


def generate(root,report):
    by_key={s['key']:s for s in report['scopes']}
    for s in by_key.values():
        s.pop('practice',None)
        if not s['externalDependencies'] or s['children']:
            continue
        if report['subject']=='mathematics':
            tasks=maths_chain(s,by_key)
            if not tasks:
                continue
            mode='Paired'
            note='Work in order. Keep earlier results for the following parts.'
            questions=tasks
        else:
            choice=plan(s,by_key)
            if not choice:
                continue
            mode,note=choice
            previous=by_key[s['externalDependencies'][0]['from']]
            tasks=[previous,s] if mode=='Paired' else [s]
            questions=[s]
        cells=marking_cells(tasks)
        if not cells:
            continue
        title='Complete '+' then '.join(t['key'] for t in tasks) if mode=='Paired' else 'Answer only '+s['key']
        practice={'mode':mode,'tasks':[t['key'] for t in tasks],'instruction':note,
                  'markingCells':[t['markingUnitMembers'] for t in cells]}
        for field,items in [('question',questions),('scheme',cells)]:
            file=f"practice/{s['key']}-{field}.pdf"
            practice[field+'File']=file
            practice[field+'PdfSha256']=compose(root,items,field,root/file,(title,note))
        s['practice']=practice
