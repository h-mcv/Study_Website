"""Regression tests for component-cover and stacked-cell layout, independent of coordinates in the actual paper."""
import unittest, tempfile, os, re
from pathlib import Path
import fitz
from blind_pilot import inspect, detect, scheme_regions, text_for, context_for, dependencies, render_question_regions
from test_blind_pilot import page,line,box

class TableScheme(unittest.TestCase):
 def test_component_and_stacked_labels(self):
  with fitz.open() as d:
   for comp in (1,2):
    p=page(d);line(p,75,f'Paper {comp}: Marking Scheme',175);line(p,110,'Structure of the marking scheme');line(p,145,'Q1 summary only')
    for sub in ('i','ii'):
     p=page(d);line(p,75,'Q1 Model Solution - 30 Marks');p.draw_line((50,60),(545,60));p.draw_line((50,82),(545,82));line(p,100,'(a)',55);line(p,100,f'Component {comp} solution {sub}',95);line(p,115,f'({sub})',55);line(p,120,'Scale 10C',330);p.draw_line((50,195),(545,195))
    p=page(d);line(p,75,'Q2 Model Solution - 30 Marks');p.draw_line((50,60),(545,60));p.draw_line((50,82),(545,82));line(p,100,'(a)',55);line(p,120,'Scale 10C',330);p.draw_line((50,195),(545,195))
   p=page(d);line(p,75,'Marcanna Breise');line(p,100,'UNRELATED APPENDIX')
   pp=inspect(d);nodes,roots,issues,_,_=detect(pp,True,'2');self.assertEqual(roots,['Q1','Q2']);self.assertEqual(set(nodes),{'Q1','Q1A','Q1AI','Q1AII','Q2','Q2A'});self.assertEqual(issues,[])
   self.assertEqual(nodes['Q1A'].children,['Q1AI','Q1AII']); rr=scheme_regions(nodes,'Q1A',pp);self.assertEqual([r['page'] for r in rr],[6,7]);self.assertNotIn('Component 1',text_for(pp,rr));self.assertNotIn('APPENDIX',text_for(pp,scheme_regions(nodes,'Q2',pp)))
   self.assertEqual(detect(pp,True,None)[0],{})
 def test_formula_precedes_label(self):
  with fitz.open() as d:
   p=page(d);line(p,70,'Question 1 (30 marks)');line(p,95,'(a) (i) Prove a result.');box(p,120,240);line(p,258,'A fraction above label',113,12);line(p,264,'(ii)',85,11);line(p,282,'Find the next value.',113);box(p,300,650);p=page(d);line(p,75,'Page for extra work')
   pp=inspect(d);q,*_=detect(pp);self.assertLess(q['Q1AII'].start[1],250);self.assertGreater(q['Q1AII'].start[1],240)
 def test_context_contiguous_merge(self):
  rr=[{'page':1,'rect':[0,20,100,60]}];ctx=[{'page':1,'rect':[0,10,100,20]}]
  combined,count,mapping=render_question_regions(ctx,rr);self.assertEqual(combined,[{'page':1,'rect':[0,10,100,60]}]);self.assertEqual(count,0);self.assertEqual(mapping,[[0,1]])
 def test_real_replay_if_supplied(self):
  root=os.environ.get('STUDYLC_REAL_REPLAY');
  if not root:self.skipTest('Set STUDYLC_REAL_REPLAY to the supplied originals folder')
  with fitz.open(Path(root)/'paper.pdf') as pd,fitz.open(Path(root)/'scheme.pdf') as sd:
   pp,sp=inspect(pd),inspect(sd);q,qr,qi,_,_=detect(pp);s,sr,si,_,_=detect(sp,True,'2');self.assertEqual(len(q),62);self.assertEqual(set(q),set(s));self.assertEqual(qr,sr);self.assertEqual(qi+si,[])
   for k,n in q.items():
    if n.children:continue
    txt=text_for(sp,scheme_regions(s,k,sp));self.assertEqual(len(re.findall(r'\bScale\s+\d+[A-D]\b',txt)),1,k)
   self.assertNotIn('Section B',text_for(pp, __import__('blind_pilot').rectangles(pp,q['Q6'].start,q['Q6'].end)))
   self.assertIn('circles c:',text_for(pp,context_for(q,'Q3BII',pp)));self.assertNotIn('circle k',text_for(pp,context_for(q,'Q3B',pp)));self.assertEqual(set(dependencies(q,pp)),{'Q3BII','Q8BII','Q9BII'})
if __name__=='__main__':unittest.main()
