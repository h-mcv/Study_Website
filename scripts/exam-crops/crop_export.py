#!/usr/bin/env python3
"""Export separate source-bound StudyLC question and marking-scheme PDF crops.

Companion to the existing index/extractor, not a question-boundary detector.
Uses recorded displayed-page percentage rectangles only. No AI or grading.
"""
from __future__ import annotations
import argparse, hashlib, json, math, os, re, shutil, tempfile, urllib.request, urllib.parse, zipfile
from pathlib import Path
import fitz

HERE = Path(__file__).resolve().parent
ARCHIVE = 'https://raw.githubusercontent.com/h-mcv/sec-exam-papers-public/main/'
MAX_BYTES = 100 * 1024 * 1024
SHA = re.compile(r'[a-f0-9]{64}\Z')
SAFE_KEY = re.compile(r'[A-Za-z0-9][A-Za-z0-9_-]{0,99}\Z')


def digest(data): return hashlib.sha256(data).hexdigest()

def check_source(path, sha):
    if not isinstance(path, str) or not re.fullmatch(r'(?:lc|jc)/[A-Za-z0-9_-]+/\d{4}/[A-Za-z0-9_./-]+\.pdf', path) or any(p in ('', '.', '..') for p in path.split('/')):
        raise ValueError(f'Invalid source path: {path!r}')
    if not isinstance(sha, str) or not SHA.fullmatch(sha):
        raise ValueError(f'Invalid SHA-256 for {path}')


def verify(data, sha):
    if len(data) > MAX_BYTES or not data.startswith(b'%PDF-') or digest(data) != sha:
        raise ValueError('PDF signature, size or SHA-256 mismatch')
    return data


class SourceStore:
    def __init__(self, packets=None, archive=None, download=False):
        self.packets = Path(packets).expanduser() if packets else None
        self.archive = Path(archive).expanduser() if archive else None
        self.download = download
        self.cache = {}
        self.members = {}
        self.files = {}
        if self.packets:
            if not self.packets.exists(): raise ValueError(f'Packet path not found: {self.packets}')
            zips = [self.packets] if self.packets.is_file() else sorted(self.packets.rglob('*.zip'))
            if self.packets.is_dir():
                for p in self.packets.rglob('*.pdf'):
                    self.files.setdefault(p.name, []).append(p)
            for z in zips:
                with zipfile.ZipFile(z) as f:
                    for entry in f.infolist():
                        if not entry.is_dir() and entry.filename.lower().endswith('.pdf') and entry.file_size <= MAX_BYTES:
                            self.members.setdefault(Path(entry.filename).name, []).append((z, entry.filename))

    def load(self, path, sha):
        check_source(path, sha)
        if sha in self.cache: return self.cache[sha]
        if self.archive:
            p = self.archive / path
            if p.is_file():
                data = verify(p.read_bytes(), sha); self.cache[sha] = data; return data
        # Prepared packets normally store source PDFs under pdf/<sha256>.pdf.
        for name in (sha+'.pdf', Path(path).name):
            for p in self.files.get(name, []):
                if p.stat().st_size <= MAX_BYTES:
                    data = p.read_bytes()
                    if digest(data) == sha:
                        self.cache[sha] = verify(data, sha); return self.cache[sha]
            for z, member in self.members.get(name, []):
                with zipfile.ZipFile(z) as f:
                    data = f.read(member)
                if digest(data) == sha:
                    self.cache[sha] = verify(data, sha); return self.cache[sha]
        if self.download:
            url = ARCHIVE + urllib.parse.quote(path, safe='/')
            with urllib.request.urlopen(url, timeout=45) as response:
                data = response.read(MAX_BYTES+1)
            self.cache[sha] = verify(data, sha); return self.cache[sha]
        raise ValueError(f'Original PDF not found with matching hash: {path}. Supply --packets, --archive-root or --download.')


def regions(value, num_pages):
    if not isinstance(value, list) or not value or len(value) > 100:
        raise ValueError('Missing or excessive crop rectangles')
    result = []
    for r in value:
        if not isinstance(r, dict): raise ValueError('Invalid crop record')
        p, a = r.get('page'), r.get('rect')
        if type(p) is not int or not 1 <= p <= num_pages:
            raise ValueError(f'Invalid physical PDF page: {p!r}')
        if not isinstance(a, list) or len(a) != 4 or any(type(x) not in (int,float) or not math.isfinite(x) or not 0 <= x <= 100 for x in a) or not (a[0]<a[2] and a[1]<a[3]):
            raise ValueError(f'Invalid displayed-page percentage rectangle: {a!r}')
        result.append({'page':p,'rect':a})
    return result


def compose_context(source, context_count=0, max_height=None, gap=8, join_tail=False):
    """Compose compact shared context above first question at original physical scale.

    Source must be the raster-only crop document created by export_pdf, not the
    original PDF. Return a new document and exact region-to-output placement.
    Longer context remains on separate pages; never scale or discard content.
    """
    if type(context_count) is not int or not 0 <= context_count < len(source):
        raise ValueError('Invalid context count')
    combine = False
    if context_count and max_height is not None:
        context_height = sum(source[i].rect.height for i in range(context_count))
        total = context_height + source[context_count].rect.height + gap * context_count
        combine = total <= max_height
    output = fitz.open(); mapping = []
    try:
        start = 0
        if combine:
            first = context_count + 1
            # A change in column width can divide one prompt into two
            # consecutive rectangles. Keep both at original scale.
            if join_tail and first<len(source) and total+source[first].rect.height<=max_height:
                total+=source[first].rect.height
                first+=1
            width = max(source[i].rect.width for i in range(first))
            target = output.new_page(width=width, height=total)
            y = 0
            for i in range(first):
                b = source[i].rect
                r = fitz.Rect(0,y,b.width,y+b.height)
                target.show_pdf_page(r,source,i)
                mapping.append({'regionIndex':i,'outputPage':1,'rectPt':list(r),'role':'context' if i<context_count else 'question'})
                y += b.height + (gap if i<context_count else 0)
            start = first
        for i in range(start,len(source)):
            b = source[i].rect
            target = output.new_page(width=b.width,height=b.height)
            target.show_pdf_page(target.rect,source,i)
            mapping.append({'regionIndex':i,'outputPage':len(output),'rectPt':list(target.rect),'role':'context' if i<context_count else 'question'})
        return output,mapping
    except BaseException:
        output.close();raise


def export_pdf(doc, selections, target, dpi, context_count=0):
    # Render only the selected rectangle. No invisible off-crop text is carried.
    crops = fitz.open()
    try:
        selections=regions(selections, doc.page_count)
        for selection in selections:
            page = doc[selection['page']-1]; bounds = page.rect
            a = selection['rect']
            clip = fitz.Rect(bounds.x0+bounds.width*a[0]/100, bounds.y0+bounds.height*a[1]/100,
                             bounds.x0+bounds.width*a[2]/100, bounds.y0+bounds.height*a[3]/100)
            # Bound memory before allocating the raster, including pixel rounding.
            if (math.ceil(clip.width*dpi/72)+2)*(math.ceil(clip.height*dpi/72)+2)>50_000_000:
                raise ValueError('Crop too large')
            pix = page.get_pixmap(dpi=dpi, clip=clip, alpha=False, annots=False)
            if pix.width < 1 or pix.height < 1: raise ValueError('Empty crop')
            if pix.width*pix.height > 50_000_000: raise ValueError('Crop too large')
            target_page = crops.new_page(width=clip.width,height=clip.height)
            target_page.insert_image(target_page.rect,pixmap=pix)
        max_height=doc[selections[context_count]['page']-1].rect.height
        join_tail=False
        if context_count and context_count+1<len(selections):
            a,b=selections[context_count:context_count+2]
            join_tail=(a['page']==b['page'] and a['rect'][0]==b['rect'][0]==0
                       and a['rect'][2]<b['rect'][2] and abs(a['rect'][3]-b['rect'][1])<.0001)
        output,mapping=compose_context(crops,context_count,max_height,join_tail=join_tail)
        try: output.save(target,garbage=4,deflate=True)
        finally: output.close()
    finally: crops.close()
    with fitz.open(target) as saved:
        if saved.page_count != max(m['outputPage'] for m in mapping): raise ValueError('Unexpected saved crop count')
        if any(not p.get_images() for p in saved): raise ValueError('Missing image in saved crop')
        if any(p.get_text().strip() for p in saved): raise ValueError('Unexpected extractable text in raster crop')
    return mapping


def from_index(raw):
    """Adapt existing manual v2 index without inventing any missing crop."""
    result = {k:raw.get(k) for k in ('paperFile','paperSha256','schemeFile','schemeSha256')}
    result['questions'] = []
    result['unavailable'] = []
    for q in raw['questions']:
        c = q.get('content') or {}
        if c.get('version') != 2 or not c.get('question',{}).get('regions') or not (c.get('scheme') or {}).get('regions'):
            result['unavailable'].append(q['key']); continue
        for k, prefix in [('question','paper'),('scheme','scheme')]:
            s=c[k]
            if s.get('sourceFile') != result[prefix+'File'] or s.get('sourceSha256') != result[prefix+'Sha256']:
                raise ValueError(f'Content source mismatch for {q["key"]} {k}')
        result['questions'].append({'key':q['key'],'question':c['question']['regions'],'scheme':c['scheme']['regions'],'sharedContext':c.get('sharedContext',[]),'dependencies':c.get('dependencies',[]),'topics':q.get('topics',[])})
    return result


def run(plans, store, out, dpi=220):
    out = Path(out).expanduser().resolve()
    if out.exists(): raise ValueError(f'Output already exists: {out}')
    if not 120<=dpi<=300: raise ValueError('DPI must be between 120 and 300')
    out.parent.mkdir(parents=True,exist_ok=True)
    temp = Path(tempfile.mkdtemp(prefix='.studylc-crops-',dir=out.parent))
    report={'version':2,'purpose':'crop-review-only','publicationApproved':False,'automaticMarkingReady':False,'papers':[],'questionPairs':0}
    seen=set()
    try:
        for plan in plans:
            pf,ph,sf,sh = (plan[k] for k in ('paperFile','paperSha256','schemeFile','schemeSha256'))
            check_source(pf,ph);check_source(sf,sh)
            if pf in seen: raise ValueError(f'Duplicate paper: {pf}')
            seen.add(pf)
            with fitz.open(stream=store.load(pf,ph),filetype='pdf') as paper, fitz.open(stream=store.load(sf,sh),filetype='pdf') as scheme:
                folder=Path(pf).with_suffix(''); qdir=temp/folder/'questions'; sdir=temp/folder/'marking-schemes'; qdir.mkdir(parents=True);sdir.mkdir(parents=True)
                r={'paperFile':pf,'paperSha256':ph,'schemeFile':sf,'schemeSha256':sh,'sourcePageCount':paper.page_count,'schemePageCount':scheme.page_count,'unavailable':plan.get('unavailable',[]),'questions':[]}
                keys=set()
                for q in plan['questions']:
                    key=q['key']
                    if not isinstance(key,str) or not SAFE_KEY.fullmatch(key) or key.casefold() in keys: raise ValueError(f'Duplicate or unsafe key: {key!r}')
                    keys.add(key.casefold())
                    context=q.get('sharedContext',[])
                    for c in context:
                        if c.get('sourceFile')!=pf or c.get('sourceSha256')!=ph: raise ValueError(f'Shared context source mismatch: {key}')
                    # Keep shared material ahead of the question; do not silently omit it.
                    qregions = regions(context+q['question'],paper.page_count)
                    sregions = regions(q['scheme'],scheme.page_count)
                    qp=qdir/(key+'.pdf');sp=sdir/(key+'.pdf')
                    qlayout=export_pdf(paper,qregions,qp,dpi,len(context));slayout=export_pdf(scheme,sregions,sp,dpi)
                    for placement in slayout: placement['role']='scheme'
                    r['questions'].append({'key':key,'topics':q.get('topics',[]),'dependencies':q.get('dependencies',[]),'questionFile':qp.relative_to(temp).as_posix(),'schemeFile':sp.relative_to(temp).as_posix(),'questionRegions':qregions,'schemeRegions':sregions,'contextRegionCount':len(context),'contextPageCount':len({m['outputPage'] for m in qlayout if m['role']=='context'}),'questionLayout':qlayout,'schemeLayout':slayout,'questionOutputPages':max(m['outputPage'] for m in qlayout),'schemeOutputPages':max(m['outputPage'] for m in slayout),'dependencyReviewRequired':bool(q.get('dependencies',[])),'questionPdfSha256':digest(qp.read_bytes()),'schemePdfSha256':digest(sp.read_bytes()),'reviewStatus':'recorded-regions-exported; independent visual review required'})
                    report['questionPairs']+=1
                report['papers'].append(r)
        if not report['questionPairs']: raise ValueError('No source-bound crop pairs available')
        (temp/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
        # Never overwrite existing output; the rename is on the same filesystem.
        if out.exists(): raise ValueError(f'Output appeared during export: {out}')
        os.rename(temp,out)
        return report
    finally:
        if temp.exists(): shutil.rmtree(temp)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--packets',type=Path,help='Prepared packet ZIP or folder containing ZIPs/PDFs')
    p.add_argument('--archive-root',type=Path,help='Folder containing archive-relative lc/ and jc/ PDF paths')
    p.add_argument('--download',action='store_true',help='Fetch missing sources from the original public GitHub archive; verify SHA-256')
    p.add_argument('--index',type=Path,action='append',help='Existing manual v2 per-paper index JSON; repeat for multiple papers')
    p.add_argument('--plan',type=Path,default=HERE/'pilot-plan.json',help='Explicit crop plan; defaults to the included two-paper pilot')
    p.add_argument('--out',type=Path,required=True);p.add_argument('--dpi',type=int,default=220)
    args=p.parse_args()
    try:
        plans=[from_index(json.loads(p.read_text())) for p in args.index] if args.index else json.loads(args.plan.read_text())['papers']
        report=run(plans,SourceStore(args.packets,args.archive_root,args.download),args.out,args.dpi)
        print(f"Exported {report['questionPairs']} separate question/marking-scheme pairs from {len(report['papers'])} papers.")
        print(f'Output: {args.out.resolve()}');print('Candidate crops only; no automatic grading or publication approval.')
        return 0
    except (ValueError,OSError,KeyError,TypeError,RuntimeError,zipfile.BadZipFile) as e:
        print(f'Blocked: {e}');return 1

if __name__=='__main__': raise SystemExit(main())
