"""Resumable offline bank extraction. Only complete pilot folders become candidates."""
import argparse
from concurrent.futures import ProcessPoolExecutor, as_completed
import fcntl
import hashlib
import json
from pathlib import Path
import re

import fitz
from blind_pilot import run, inspect, subjects

PAPERS = Path.home()/'sec-exam-papers-public'
SCHEMES = Path.home()/'Downloads/SEC-Markings'
ALIASES = dict(maths='mathematics', history='history----later-modern',
               mandarin='mandarin-chinese', pe='physical-education')
ALIASES.update({'applied-maths':'applied-mathematics','physics-chemistry':'physics-and-chemistry',
                'politics-society':'politics-and-society','materials-tech-wood':'wood-technology'})
LEVEL = dict(higher='A',ordinary='G',common='C',foundation='B')


def save(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
    tmp.replace(path)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def scheme_subject(cycle,subject):
    if cycle=='lc' and subject=='home-economics':
        return 'home-economics-s-and-s'
    if cycle=='jc':
        return {'dcg':'graphics','technology':'applied-technology'}.get(subject,ALIASES.get(subject,subject))
    return ALIASES.get(subject,subject)


def missing_reason(paper,papers,schemes,choices):
    cycle,subject,year,name=paper.relative_to(papers).parts
    if choices:
        return 'Multiple candidate schemes. Verify the sitting before pairing.'
    if 'practical-test' in name:
        return 'Separate practical paper. No matching common-level practical scheme.'
    folder=schemes/cycle/scheme_subject(cycle,subject)/year
    if not any(folder.glob('*.pdf')):
        return f'No {year} scheme for this subject in the local scheme bank.'
    return 'Other schemes exist for this year, but none matches the level and language.'


def inventory(papers, schemes, supplemental=None):
    index = {}
    for source in (schemes,supplemental):
        if source is None:
            continue
        for path in source.glob('*/*/*/*.pdf'):
            cycle,subject,year,name = path.relative_to(source).parts
            m = re.fullmatch(cycle.upper()+r'\d{3}([AGCB])LP000([EI]V)\.pdf',name)
            if m:
                index.setdefault((cycle,subject,year,*m.groups()),[]).append(path)
    for paper in sorted(papers.glob('*/*/*/*.pdf')):
        cycle,subject,year,name = paper.relative_to(papers).parts
        mapped = scheme_subject(cycle,subject)
        match = re.search(r'(higher|ordinary|common|foundation)-level-(ev|iv|bv)\.pdf$',name)
        options = []
        if match:
            language = 'IV' if match[2]=='iv' else 'EV'
            options = index.get((cycle,mapped,year,LEVEL[match[1]],language),[])
        yield paper,options


def extract(job):
    paper,scheme,out = job
    try:
        if not out.exists():
            if '-map-' in paper.name or 'source-paper-' in paper.name:
                return 'Supporting material only'
            with fitz.open(paper) as doc:
                cover = subjects.cover_subject(inspect([doc[0]])[0])
            if not cover:
                return 'Unrecognised paper layout'
            report = run(paper,scheme,out,120)
        else:
            report = json.loads((out/'report.json').read_text())
        if report['paperSha256']!=sha(paper) or report['schemeSha256']!=sha(scheme):
            return 'Source changed during extraction'
        if not report['summary']['schemePDFs']:
            return 'No paired marking units'
        return ''
    except Exception as exc:
        return f'{type(exc).__name__}: {str(exc)[:240]}'


def batch(root, workers, retry, papers=PAPERS, schemes=SCHEMES):
    if not papers.is_dir() or not schemes.is_dir():
        raise FileNotFoundError('Both bank folders are required')
    states = root/'states'
    states.mkdir(parents=True,exist_ok=True)
    records, jobs, seen = [], {}, {}
    supplemental = root/'supplemental'
    for paper,choices in inventory(papers,schemes,supplemental):
        src = paper.relative_to(papers).as_posix()
        scheme = choices[0] if len(choices)==1 else None
        fingerprint = sha(paper)+(sha(scheme) if scheme else '')
        slug = re.sub('[^a-z0-9-]','-',src[:-4].replace('/paper-','-').lower())
        key = slug+'-'+hashlib.sha256(fingerprint.encode()).hexdigest()[:16]
        if src.startswith('lc/maths/') and 'paper-one-higher' in src and (root/'pairs'/key/'report.json').exists():
            previous=json.loads((root/'pairs'/key/'report.json').read_text())
            if not previous['summary']['schemePDFs']:
                key += '-chapters'
        if src.startswith('lc/maths/') and ('foundation' in src or 'ordinary' in src):
            key += '-tables2'
        if src.startswith(('jc/history/','jc/home-economics/','jc/science/')):
            key += '-edges2'
        if src.startswith(('jc/french/','jc/german/')):
            key += '-language2'
        if (src.startswith(('jc/german/','jc/spanish/','lc/italian/'))
                or src.startswith('lc/irish/') and 'higher-level' in src
                or src.startswith('lc/english/') and ('one-ordinary' in src or '/2022/paper-paper-two' in src)):
            key += '-panels3'
        if src.startswith('jc/english/'):
            key += '-header4'
        if src.startswith('lc/maths/') and ('foundation' in src or 'paper-two-ordinary' in src or '2020/paper-paper-two' in src):
            key+='-credit4'
        if src.startswith('lc/history/'):
            key+='-period1'
        if (src.startswith(('jc/english/','lc/english/','lc/history/'))
                or src.startswith('lc/irish/') and 'paper-two' in src
                or src.startswith('lc/french/') and 'aural' not in src):
            key+='-tasks2'
        if (src.startswith('lc/history/') or src.startswith('lc/irish/') and 'paper-two' in src
                or src.startswith(('lc/french/','lc/german/')) and 'aural' not in src
                or src.startswith('lc/english/') and 'paper-one' in src):
            key+='-tasks3'
        if (src.startswith(('lc/english/','lc/italian/','lc/spanish/','lc/german/'))
                and 'aural' not in src):
            key+='-tasks4'
        if (src.startswith('lc/german/') and any(y in src for y in ('/2023/','/2024/')) and 'paper-higher' in src
                or src.startswith('lc/history/') and 'higher' in src
                or src.startswith('lc/english/') and 'paper-two' in src):
            key+='-verified1'
        if (src.startswith('lc/maths/') or src.startswith(('lc/french/','lc/italian/')) and 'aural' in src
                or src.startswith('lc/irish/') and 'foundation' in src):
            key+='-gaps1'
        if (src.startswith(('lc/french/','lc/german/')) and 'aural' in src):
            key+='-gaps2'
        source = None
        if scheme:
            source = scheme.relative_to(schemes if scheme.is_relative_to(schemes) else root).as_posix()
        row = dict(paper=src, scheme=source,
                   key=key)
        records.append(row)
        if not scheme:
            row['reason']=missing_reason(paper,papers,schemes,choices)
        elif fingerprint in seen:
            row['duplicate']=seen[fingerprint]
        else:
            seen[fingerprint]=key
            state = states/(key+'.json')
            out = root/'pairs'/key
            if state.exists():
                old=json.loads(state.read_text())
                if old.get('reason') and not (retry and re.search(retry,src)):
                    row.update(old)
                    continue
                if not old.get('reason') and (out/'report.json').exists():
                    continue
            jobs[key]=(paper,scheme,out)
    if not records or not any(r['scheme'] for r in records):
        raise ValueError('No matched bank inputs. Retaining last inventory.')
    save(root/'pending.json',records)
    save(root/'schemes.json',[p.relative_to(schemes).as_posix() for p in sorted(schemes.rglob('*.pdf'))])
    print(len(records),'papers,',len(jobs),'pending',flush=True)
    if not jobs:
        save(root/'inventory.json',records)
        return
    with ProcessPoolExecutor(max_workers=workers) as pool:
        futures = {k:pool.submit(extract,j) for k,j in jobs.items()}
        lookup={v:k for k,v in futures.items()}
        for future in as_completed(lookup):
            key = lookup[future]
            reason = future.result()
            save(states/(key+'.json'),{'reason':reason})
            print(key,reason or 'OK',flush=True)
    for row in records:
        if row['key'] in jobs:
            row.update(json.loads((states/(row['key']+'.json')).read_text()))
    save(root/'inventory.json',records)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path)
    parser.add_argument('--workers',type=int,default=5,choices=range(1,9))
    parser.add_argument('--retry',metavar='PAPER_REGEX',help='Retry failed paths matching this expression')
    args=parser.parse_args()
    args.root.mkdir(parents=True,exist_ok=True)
    with (args.root/'.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        batch(args.root,args.workers,args.retry)
