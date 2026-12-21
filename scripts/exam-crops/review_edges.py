"""Render flagged boundaries once per source edge, grouped across related scopes."""
import argparse
import json
from pathlib import Path

import fitz
from blind_pilot import inspect, edge_risks
from crop_export import digest


def edges(folder):
    report=json.loads((folder/'report.json').read_text())
    for kind, field in [('paper','questionRenderRegions'),('scheme','schemeRegions')]:
        raw=(folder/'originals'/f'{kind}.pdf').read_bytes()
        if digest(raw)!=report[kind+'Sha256']:
            raise ValueError(f'Source changed: {folder} {kind}')
        with fitz.open(stream=raw,filetype='pdf') as doc:
            seen=set()
            cache={}
            for scope in report['scopes']:
                flags=scope['flags']
                for region in scope[field]:
                    number=region['page']
                    if not any(f.startswith(kind+':possible-') and f.endswith(f':page-{number}') for f in flags):
                        continue
                    if number not in cache:
                        cache[number]=inspect([doc[number-1]])[0]
                    pg=cache[number]
                    for pct in region['rect'][1::2]:
                        y=pg.height*pct/100
                        if (number,pct) in seen:
                            continue
                        text,graphic=edge_risks(pg,region['rect'],y)
                        if not text and not graphic:
                            continue
                        seen.add((number,pct))
                        if pg.width>2000:
                            raise ValueError('Page too wide for review strips')
                        band=fitz.Rect(0,max(0,y-24),pg.width,min(pg.height,y+24))
                        pix=doc[number-1].get_pixmap(clip=band,dpi=144,annots=False)
                        label=f'{folder.name}   {kind}   page {number}   {y:.1f} pt'
                        yield label,pix,(y*2-pix.y)/pix.height


def build(folders, target):
    count=0
    with fitz.open() as out:
        for folder in folders:
            for label,pix,ratio in edges(folder):
                if count%10==0:
                    page=out.new_page(width=660,height=810)
                top=10+78*(count%10)
                page.insert_text((20,top+10),label,fontsize=9)
                rect=fitz.Rect(20,top+15,640,top+65)
                page.insert_image(rect,pixmap=pix,keep_proportion=False)
                y=rect.y0+ratio*rect.height
                page.draw_line((20,y),(640,y),color=(1,0,0),width=.45,stroke_opacity=.65)
                count+=1
        if count:
            with target.open('xb') as f:
                f.write(out.tobytes(deflate=True))
    print(count,'distinct flagged edges')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target',type=Path)
    parser.add_argument('folders',type=Path,nargs='+')
    args=parser.parse_args()
    build(args.folders,args.target)
