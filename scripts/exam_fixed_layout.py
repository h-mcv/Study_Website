#!/usr/bin/env python3
"""Deterministic, reviewed-slot PDF publisher. Layout is trusted local data;
content can be model-generated but contains strings only, never drawing code.
Proof layouts are deliberately not eligible for normal publishing.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import fitz

FONTS = {'body': ('Carlito', 'Regular'), 'bold': ('Carlito', 'Bold'),
         'italic': ('Carlito', 'Italic'), 'serif': ('Caladea', 'Regular'),
         'serifbold': ('Caladea', 'Bold')}

def font_files():
    out = {}
    for key, (family, style) in FONTS.items():
        path = subprocess.check_output(['fc-match', '-f', '%{file}', f'{family}:style={style}'], text=True).strip()
        if not path or family.lower() not in Path(path).name.lower():
            raise ValueError(f'Install the metric-compatible {family} {style} font before publishing.')
        out[key] = path
    return out

def rect(value, w, h):
    if len(value) != 4 or any(not isinstance(n, (int, float)) or not math.isfinite(n) for n in value):
        raise ValueError('Invalid template rectangle')
    a,b,c,d=value
    if not (0 <= a < c <= w + .01 and 0 <= b < d <= h + .01):
        raise ValueError(f'Template region outside page: {value}')
    return fitz.Rect(value)

def render(layout, values, destination, *, proof=False, fonts=None):
    if layout.get('status') != 'approved' and not proof:
        raise ValueError('Template has not passed release qualification.')
    if not isinstance(values, dict) or any(not isinstance(v,str) or len(v)>12000 or '\x00' in v for v in values.values()):
        raise ValueError('Content must be bounded plain text values keyed by reviewed slot IDs.')
    pages=layout['pages']; expected={b['slot'] for p in pages for b in p['blocks'] if b['type']=='text' and 'slot' in b}
    if expected != set(values):
        raise ValueError(f'Slot mismatch; missing={sorted(expected-set(values))}; unexpected={sorted(set(values)-expected)}')
    font_paths=fonts or font_files()
    with fitz.open() as doc:
        for p in pages:
            w,h=p['size']
            if not (250<=w<=1500 and 250<=h<=1800):raise ValueError('Unsupported page size')
            page=doc.new_page(width=w,height=h)
            for k,v in font_paths.items():page.insert_font(fontname='SL'+k,fontfile=v)
            for b in p['blocks']:
                r=rect(b['box'],w,h); typ=b['type']
                if typ=='text':
                    if ('slot' in b)==('text' in b):raise ValueError('Text requires one source')
                    content=values[b['slot']] if 'slot' in b else b['text']
                    if not content.strip():raise ValueError('Empty required content')
                    font=b.get('font','body');size=b.get('size',12);line=b.get('lineHeight',1.22)
                    if font not in font_paths or not 8<=size<=36 or not .9<=line<=2:raise ValueError('Invalid text style')
                    remaining=page.insert_textbox(r,content,fontname='SL'+font,fontsize=size,lineheight=line,align=b.get('align',0),color=(0,0,0))
                    if remaining<-.01:raise ValueError(f'Content does not fit page {page.number+1}, slot {b.get("slot",content[:60])}: {remaining:.2f} pt')
                elif typ=='box':
                    gray=b.get('fill');fill=None if gray is None else (gray,gray,gray)
                    page.draw_rect(r,color=(0,0,0),fill=fill,width=b.get('weight',.5))
                elif typ=='ruled':
                    pitch=b.get('pitch',25.5); rows=b['rows']
                    if rows<1 or rows>60 or not 10<=pitch<=40 or abs(r.height-rows*pitch)>2:raise ValueError('Ruled box geometry mismatch')
                    page.draw_rect(r,color=(0,0,0),width=1)
                    for i in range(1,rows):page.draw_line((r.x0,r.y0+r.height*i/rows),(r.x1,r.y0+r.height*i/rows),color=(0,0,0),width=.5)
                else:raise ValueError('Unsupported trusted block type: '+typ)
        doc.set_metadata({'title': layout.get('title','StudyLC practice document'), 'author':'StudyLC', 'subject':'Unofficial practice material' if not proof else 'Layout qualification proof, not a complete examination'})
        destination=Path(destination);destination.parent.mkdir(parents=True,exist_ok=True)
        temp=destination.with_suffix('.tmp.pdf');doc.save(temp,garbage=4,deflate=True);temp.replace(destination)
    with fitz.open(destination) as check:
        if check.page_count!=len(pages):raise ValueError('Rendered page count mismatch')
        for i,p in enumerate(pages):
            if abs(check[i].rect.width-p['size'][0])>.05 or abs(check[i].rect.height-p['size'][1])>.05:raise ValueError('Rendered dimensions mismatch')
    return len(pages)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('layout',type=Path);parser.add_argument('content',type=Path);parser.add_argument('out',type=Path);parser.add_argument('--proof',action='store_true');args=parser.parse_args()
    print(f'Rendered {render(json.loads(args.layout.read_text()),json.loads(args.content.read_text()),args.out,proof=args.proof)} pages')
