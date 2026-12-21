#!/usr/bin/env python3
"""Build nested practice scopes from hash-verified *existing* crop reports.
Explicit child lists are required; missing children never become complete groups.
Only explicitly recorded, source-linked prerequisite results are shown.
"""
import argparse, hashlib, json, os, re, shutil, tempfile
from pathlib import Path
import fitz
from crop_export import digest, SAFE_KEY, check_source, regions


def contained(a,b):
    return a['page']==b['page'] and all(x<=y+1e-6 for x,y in zip(b['rect'][:2],a['rect'][:2])) and all(x>=y-1e-6 for x,y in zip(b['rect'][2:],a['rect'][2:]))


def resolve_groups(leaves, groups):
    mapping={}
    for g in groups:
        k=g['key']; children=g['children']
        if not SAFE_KEY.fullmatch(k) or k in leaves or k in mapping or not isinstance(children,list) or not children or len(set(children))!=len(children):
            raise ValueError(f'Invalid group: {k}')
        mapping[k]=children
    cache={}
    def walk(k, stack):
        if k in leaves: return [k]
        if k in stack: raise ValueError(f'Hierarchy cycle: {k}')
        if k not in mapping: raise ValueError(f'Missing expected child: {k}')
        if k not in cache:
            r=[v for c in mapping[k] for v in walk(c,stack|{k})]
            if len(set(r))!=len(r): raise ValueError(f'Duplicate descendant: {k}')
            cache[k]=r
        return cache[k]
    for k in mapping: walk(k,set())
    # One direct parent per node; avoid ambiguous overlapping group trees.
    parents={}
    for k,children in mapping.items():
        for c in children:
            if c in parents: raise ValueError(f'Multiple parents: {c}')
            parents[c]=k
    return cache,parents


def checked_file(root, row, kind):
    p=(root/row[kind+'File']).resolve()
    if not p.is_relative_to(root) or not p.is_file(): raise ValueError('Unsafe or missing crop file')
    if digest(p.read_bytes())!=row[kind+'PdfSha256']: raise ValueError(f'Crop hash mismatch: {p.name}')
    return p


def pieces(root, rows, kind, page_count):
    out=[]
    for row in rows:
        p=checked_file(root,row,kind)
        rr=regions(row[kind+'Regions'],page_count)
        mm=row[kind+'Layout']
        if len(mm)!=len(rr) or sorted(m['regionIndex'] for m in mm)!=list(range(len(rr))): raise ValueError('Incomplete placement mapping')
        with fitz.open(p) as doc:
            for m in mm:
                i=m['regionIndex']; page=m['outputPage']; rect=fitz.Rect(m['rectPt']); role=m['role']
                if type(page)!=int or not 1<=page<=len(doc) or not rect.is_valid or rect.is_empty or not (doc[page-1].rect+(-.1,-.1,.1,.1)).contains(rect): raise ValueError('Invalid placement')
                if role not in (('context','question') if kind=='question' else ('scheme',)): raise ValueError('Invalid placement role')
                out.append({'region':rr[i],'file':p,'page':page-1,'clip':rect,'role':role,'key':row['key']})
    # Only remove context already covered by actual question; deduplicate exact region.
    main=[x for x in out if x['role']!='context']; kept=[]
    for x in out:
        if x['role']=='context' and any(contained(x['region'],y['region']) for y in main): continue
        if any(x['region']==y['region'] and x['role']==y['role'] for y in kept): continue
        kept.append(x)
    return sorted(kept,key=lambda x:(x['region']['page'],x['region']['rect'][1],x['region']['rect'][0]))


def render(parts, target, supplied):
    """Reassemble already isolated raster clips by original page at native size.
    White gaps represent omitted original regions, not invented source text.
    """
    doc=fitz.open(); layout=[]
    try:
        pages={}
        for p in parts: pages.setdefault(p['region']['page'],[]).append(p)
        for i,(source_page,ps) in enumerate(pages.items()):
            # Calculate original physical page dimensions from source percentages.
            a=ps[0]; l,t,r,b=a['region']['rect']; w=a['clip'].width*100/(r-l); h=a['clip'].height*100/(b-t)
            left=min(p['region']['rect'][0] for p in ps); top=min(p['region']['rect'][1] for p in ps); right=max(p['region']['rect'][2] for p in ps); bottom=max(p['region']['rect'][3] for p in ps)
            width=max((right-left)*w/100,max((p['region']['rect'][0]-left)*w/100+p['clip'].width for p in ps)); height=max((bottom-top)*h/100,max((p['region']['rect'][1]-top)*h/100+p['clip'].height for p in ps))
            # A separate, clearly labeled supplied result, not the current solution.
            lines=[]
            if i==0:
                for s in supplied:
                    lines.extend([f"Given result from {s['from']} (for this practice only):",s['text']])
            extra=0 if not lines else 14+16*len(lines)
            page=doc.new_page(width=max(width,300 if lines else width),height=height+extra)
            if lines:
                page.draw_rect(fitz.Rect(0,0,page.rect.width,extra-4),color=(.72,.76,.8),fill=(.96,.97,.98),width=.6)
                for j,line in enumerate(lines):
                    if fitz.get_text_length(line,fontname='helv',fontsize=10)>page.rect.width-16: raise ValueError('Supplied result too wide; review presentation')
                    page.insert_text((8,13+j*16),line,fontsize=10,fontname='helv',color=(.12,.16,.22))
            for p in ps:
                l,t,r,b=p['region']['rect']; x=(l-left)*w/100; y=(t-top)*h/100+extra
                dest=fitz.Rect(x,y,x+p['clip'].width,y+p['clip'].height)
                # Extract only the existing safe raster crop; no entire original page attached.
                with fitz.open(p['file']) as src: page.show_pdf_page(dest,src,p['page'],clip=p['clip'])
                layout.append({'source':p['region'],'member':p['key'],'role':p['role'],'outputPage':len(doc),'rectPt':list(dest)})
        if not len(doc): raise ValueError('No regions to render')
        doc.save(target,garbage=4,deflate=True)
    finally: doc.close()
    return layout


def add_results(root, row, target, supplied):
    """Keep the existing compact leaf layout; prepend only the supplied result strip."""
    lines=[line for s in supplied for line in (f"Given result from {s['from']} (for this practice only):",s['text'])]
    extra=14+16*len(lines); mapping=[]
    with fitz.open(checked_file(root,row,'question')) as src, fitz.open() as out:
        for i,sp in enumerate(src):
            shift=extra if i==0 else 0
            page=out.new_page(width=max(sp.rect.width,300 if shift else sp.rect.width),height=sp.rect.height+shift)
            if shift:
                page.draw_rect(fitz.Rect(0,0,page.rect.width,extra-4),color=(.72,.76,.8),fill=(.96,.97,.98),width=.6)
                for j,line in enumerate(lines):
                    if fitz.get_text_length(line,fontname='helv',fontsize=10)>page.rect.width-16: raise ValueError('Supplied result too wide; review presentation')
                    page.insert_text((8,13+j*16),line,fontsize=10,fontname='helv',color=(.12,.16,.22))
            page.show_pdf_page(fitz.Rect(0,shift,sp.rect.width,sp.rect.height+shift),src,i)
        out.save(target,garbage=4,deflate=True)
    for m in row['questionLayout']:
        r=list(m['rectPt']); shift=extra if m['outputPage']==1 else 0; r[1]+=shift;r[3]+=shift
        mapping.append({**m,'rectPt':r})
    return mapping


def expand(root, hierarchy, out):
    root=Path(root).resolve(); out=Path(out).resolve()
    if out.exists(): raise ValueError('Output exists')
    original=json.loads((root/'report.json').read_text())
    if original.get('version')!=2 or original.get('publicationApproved') is not False or original.get('automaticMarkingReady') is not False: raise ValueError('Expected candidate v2 crop report')
    bypaper={p['paperFile']:p for p in original['papers']}
    if len(bypaper)!=len(original['papers']): raise ValueError('Duplicate papers')
    plans={p['paperFile']:p for p in hierarchy['papers']}
    if len(plans)!=len(hierarchy['papers']) or not set(plans)<=set(bypaper): raise ValueError('Invalid hierarchy paper list')
    out.parent.mkdir(parents=True,exist_ok=True); temp=Path(tempfile.mkdtemp(prefix='.hierarchy-',dir=out.parent)); result={'version':1,'purpose':'hierarchical-practice-candidate','publicationApproved':False,'automaticMarkingReady':False,'papers':[],'leafPairs':0,'groupPairs':0,'providedResultScopes':0}
    try:
        for pf,paper in bypaper.items():
            check_source(pf,paper['paperSha256']);check_source(paper['schemeFile'],paper['schemeSha256']); plan=plans.get(pf,{'groups':[],'providedResults':[],'paperSha256':paper['paperSha256']})
            if plan['paperSha256']!=paper['paperSha256']: raise ValueError('Hierarchy source mismatch')
            leaves={r['key']:r for r in paper['questions']}
            if len(leaves)!=len(paper['questions']) or any(not SAFE_KEY.fullmatch(k) for k in leaves): raise ValueError('Invalid leaf keys')
            groups,parents=resolve_groups(leaves,plan['groups']); given={}
            for s in plan.get('providedResults',[]):
                a,b=s['for'],s['from']; ident=(a,b)
                if a not in leaves or b not in leaves or a==b or b not in leaves[a].get('dependencies',[]) or ident in given or not isinstance(s['text'],str) or not s['text'].isascii() or not s['text'].strip() or len(s['text'])>200 or not s.get('source') or not s.get('review'): raise ValueError('Unverified or unrelated supplied result')
                if list(leaves).index(b)>=list(leaves).index(a): raise ValueError('Prerequisite must precede target')
                given[ident]={**s,'schemePdfSha256':leaves[b]['schemePdfSha256'],'schemeRegions':leaves[b]['schemeRegions']}
            scopes=[]; folder=temp/Path(pf).with_suffix(''); (folder/'questions').mkdir(parents=True);(folder/'marking-schemes').mkdir()
            for k,members in [(k,[k]) for k in leaves]+list(groups.items()):
                selected=[leaves[m] for m in members]; external=list(dict.fromkeys((m,d) for m in members for d in leaves[m].get('dependencies',[]) if d not in members)); supplied=[]; unresolved=[]
                for pair in external:
                    if pair in given: supplied.append(given[pair])
                    else: unresolved.append({'for':pair[0],'from':pair[1]})
                q=folder/'questions'/(k+'.pdf'); s=folder/'marking-schemes'/(k+'.pdf')
                qp=pieces(root,selected,'question',paper['sourcePageCount']); sp=pieces(root,selected,'scheme',paper['schemePageCount'])
                # Keep unchanged original leaf PDF where no supplied result is needed.
                if k in leaves and not supplied:
                    shutil.copyfile(checked_file(root,selected[0],'question'),q); ql=selected[0]['questionLayout']
                elif k in leaves: ql=add_results(root,selected[0],q,supplied)
                else: ql=render(qp,q,supplied)
                if k in leaves:
                    shutil.copyfile(checked_file(root,selected[0],'scheme'),s); sl=selected[0]['schemeLayout']
                else: sl=render(sp,s,[])
                for f in (q,s):
                    with fitz.open(f) as d:
                        if not len(d) or any(not p.get_images() for p in d): raise ValueError('Invalid output crop')
                scopes.append({'key':k,'parent':parents.get(k),'children':next((g['children'] for g in plan['groups'] if g['key']==k),[]),'members':members,'topics':list(dict.fromkeys(t for r in selected for t in r['topics'])),'questionFile':q.relative_to(temp).as_posix(),'schemeFile':s.relative_to(temp).as_posix(),'questionPdfSha256':digest(q.read_bytes()),'schemePdfSha256':digest(s.read_bytes()),'questionLayout':ql,'schemeLayout':sl,'layoutFormat':'original-v2' if k in leaves else 'source-region-composed-v1','providedResults':supplied,'unresolvedDependencies':unresolved,'standaloneDependencyStatus':'needs-review' if unresolved else 'recorded-dependencies-covered','coverage':'all explicitly listed children; original completeness not independently established' if k in groups else 'recorded leaf','automaticMarkingReady':False})
                result['leafPairs' if k in leaves else 'groupPairs']+=1;result['providedResultScopes']+=bool(supplied)
            result['papers'].append({'paperFile':pf,'paperSha256':paper['paperSha256'],'schemeFile':paper['schemeFile'],'schemeSha256':paper['schemeSha256'],'unavailable':paper['unavailable'],'scopes':scopes})
        (temp/'hierarchy-report.json').write_text(json.dumps(result,indent=2)+'\n'); (temp/'source-report.json').write_text(json.dumps(original,indent=2)+'\n')
        if out.exists(): raise ValueError('Output appeared during export')
        os.rename(temp,out);return result
    finally:
        if temp.exists(): shutil.rmtree(temp)


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--crops',required=True,type=Path);p.add_argument('--hierarchy',type=Path,default=Path(__file__).with_name('hierarchy-plan.json'));p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    try:
        r=expand(a.crops,json.loads(a.hierarchy.read_text()),a.out);print(f"Exported {r['leafPairs']} leaf pairs and {r['groupPairs']} grouped pairs; {r['providedResultScopes']} scope(s) with supplied prerequisite results.")
    except (ValueError,OSError,KeyError,TypeError,RuntimeError) as e: print(f'Blocked: {e}');return 1
    return 0
if __name__=='__main__': raise SystemExit(main())
