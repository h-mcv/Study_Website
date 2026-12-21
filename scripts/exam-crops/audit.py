"""Check an extraction against its two sources and the generated PDFs locally."""
import argparse
import hashlib
import json
import re
from pathlib import Path

import fitz


def practice_pages_match(folder,pack,scopes,field):
    """Compare every embedded image, in page order, with the expected paper or key."""
    if field=='scheme':
        keys=[group[0] for group in pack['markingCells'] if group]
    else:
        keys=pack['tasks']
        if set(keys[:-1])<=set(scopes[keys[-1]].get('includedQuestionKeys',[])):
            keys=keys[-1:]
    def images(relative):
        path=(folder/relative).resolve()
        if not path.is_relative_to(folder.resolve()) or not path.is_file():
            return []
        with fitz.open(path) as pdf:
            return [[im['digest'] for im in page.get_image_info(hashes=True)] for page in pdf]
    expected=[]
    for key in keys:
        source=scopes[key]
        subdir='questions' if field=='question' else 'marking-schemes'
        if source[field+'File']!=f'{subdir}/{key}.pdf':
            return False
        pages=images(source[field+'File'])
        if not pages or not all(pages):
            return False
        expected.extend(pages)
    return bool(expected) and images(pack[field+'File'])==expected


def audit(folder):
    report = json.loads((folder / 'report.json').read_text())
    problems = list(report['issues'])
    checked = 0

    def check_file(relative, expected):
        nonlocal checked
        path = (folder / relative).resolve()
        if not path.is_relative_to(folder.resolve()) or not path.is_file():
            problems.append(f'Missing or unsafe path {relative}')
            return
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            problems.append(f'Hash mismatch {relative}')
            return
        with fitz.open(path) as pdf:
            if not len(pdf) or pdf.needs_pass:
                problems.append(f'Empty or locked PDF {relative}')
                return
        checked += 1

    for source in ('paper', 'scheme'):
        check_file(f'originals/{source}.pdf', report[source + 'Sha256'])
    scopes={s['key']:s for s in report['scopes']}
    if len(scopes)!=len(report['scopes']):
        problems.append('Duplicate scope keys')
    if set(report['rootKeys'])!={k for k,s in scopes.items() if not s['parent']}:
        problems.append('Inconsistent root list')
    for scope in report['scopes']:
        key = scope['key']
        if pack:=scope.get('practice'):
            members=[member for group in pack['markingCells'] for member in group]
            if (not pack['tasks'] or pack['tasks'][-1]!=key or len(set(members))!=len(members)
                    or set(members)!=set(pack['tasks']) or not set(members)<=scopes.keys()):
                problems.append(f'{key} practice marking coverage mismatch')
            for field in ('question','scheme'):
                check_file(pack[field+'File'],pack[field+'PdfSha256'])
                if pack['tasks'] and set(pack['tasks']+members)<=scopes.keys() and not practice_pages_match(folder,pack,scopes,field):
                    problems.append(f'{key} practice {field} pages differ from source crops')
        parent=scope['parent']
        if parent and (parent not in scopes or key not in scopes[parent]['children']):
            problems.append(f'{key} missing parent link')
        for prior in scope.get('includedQuestionKeys',[]):
            source=scopes.get(prior)
            if (not parent or not source or source['parent']!=parent or
                    source['children'] or prior not in scopes.get(parent,{}).get('children',[]) or
                    key not in scopes[parent]['children'] or
                    scopes[parent]['children'].index(prior)>=scopes[parent]['children'].index(key)):
                problems.append(f'{key} invalid earlier part {prior}')
                continue
            for region in source['questionRegions']:
                if region not in scope['contextRegions']:
                    problems.append(f'{key} missing earlier prompt region {prior}')
                elif not any(r['page']==region['page'] and
                             all(r['rect'][i]<=region['rect'][i]+.001 for i in (0,1)) and
                             all(r['rect'][i]>=region['rect'][i]-.001 for i in (2,3))
                             for r in scope['questionRenderRegions']):
                    problems.append(f'{key} earlier prompt not rendered {prior}')
        for child in scope['children']:
            if child not in scopes or scopes[child]['parent']!=key:
                problems.append(f'{key} invalid child {child}')
        if report.get('granularity')=='aligned-parts':
            if scope['schemeKey']!=key:
                problems.append(f'{key} mismatched scheme key')
            if parent and parent in scopes:
                for source in ('question','scheme'):
                    allowed={r['page'] for r in scopes[parent][source+'Regions']}
                    if any(r['page'] not in allowed for r in scope[source+'Regions']):
                        problems.append(f'{key} {source} outside parent pages')
        for field in ('question', 'scheme'):
            if not scope[field + 'File']:
                problems.append(f'{key} missing {field}')
            else:
                check_file(scope[field + 'File'], scope[field + 'PdfSha256'])
        if report.get('granularity') in ('whole-question','aligned-parts'):
            if not scope['questionText'].strip() or not scope['schemeText'].strip():
                problems.append(f'{key} missing source text')
            if scope['parent']:
                label=scope.get('printedLabel','('+key[-1].lower()+')')
                scheme_label=scope.get('pairedPrintedLabel',label)
                if label not in scope['questionText'][:120] or scheme_label not in scope['schemeText'][:120]:
                    problems.append(f'{key} missing initial part label')
            continue
        scales = scope['schemeScales']
        if scope['level'] == 'leaf' and len(scales) != 1:
            problems.append(f'{key} expected one scale, found {scales}')
        if not scope['parent']:
            marks = re.search(r'\b(\d+)\s+marks\b', scope['questionText'], re.I)
            # Parent crops already merge overlaps, so shared scales count once.
            total = sum(int(scale[:-1]) for scale in scales)
            if marks and total != int(marks[1]):
                problems.append(f'{key} totals {total} of {marks[1]} marks')
    print(folder, checked, 'PDF hashes checked', len(problems), 'issues')
    for problem in problems:
        print(problem)
    return problems


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders', nargs='+', type=Path)
    failures = [audit(folder) for folder in parser.parse_args().folders]
    raise SystemExit(int(any(failures)))
