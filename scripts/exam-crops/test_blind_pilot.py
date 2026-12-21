import json,tempfile,unittest,zipfile
from pathlib import Path
import fitz
from blind_pilot import run,inspect,detect,rectangles,context_for,dependencies,component,explicit_result
from crop_export import digest

def line(p,y,s,x=55,size=11):p.insert_text((x,y),s,fontsize=size)
def box(p,y0,y1):p.draw_rect(fitz.Rect(80,y0,535,y1),color=(0,0,0),width=.7)
def page(d,footer=True):
 p=d.new_page(width=595,height=842)
 if footer:line(p,815,'Leaving Certificate Examination',55,9)
 return p

def make_pair(root,combined=False,missing=False,year=2025):
 # Entire layout generated independently from detector: no coordinate inputs.
 p=fitz.open();a=page(p);line(a,160,'Leaving Certificate Examination 2025');line(a,195,'Mathematics');line(a,220,'Paper 1');line(a,245,'Higher Level');a=page(p);line(a,90,'Instructions');line(a,110,'Answer Question 1 and Question 2.');a=page(p);line(a,78,'Question 1 (30 marks)');line(a,105,'A shared value is x = 2.');line(a,138,'(a) Solve the equation.');box(a,155,300);line(a,335,'(b)',55);line(a,335,'(i) Find the derivative.',85);box(a,350,490);line(a,525,'(ii) Hence, use your answer to part (i).',85);box(a,545,740)
 a=page(p);line(a,75,'Question 2 (30 marks)');line(a,110,'(a) Draw a triangle.');a.draw_polyline([fitz.Point(100,160),fitz.Point(220,160),fitz.Point(160,270),fitz.Point(100,160)]);box(a,300,730)
 a=page(p);line(a,85,'(b) Explain your result.');box(a,110,700)
 a=page(p);line(a,80,'Page for extra work');box(a,100,720);p.save(root/'paper.pdf');p.close()
 s=fitz.open();a=page(s);line(a,140,f'Leaving Certificate Examination {year}');line(a,180,'Mathematics');line(a,205,'Marking Scheme');line(a,230,'Higher Level');a=page(s);line(a,70,'Structure of the marking scheme');line(a,100,'Q1',55);line(a,100,'Summary',200)
 a=page(s);line(a,65,'Model Solutions & Marking Notes - Paper 1');line(a,100,'Q1',55);line(a,100,'Model Solution - 30 Marks',95);line(a,100,'Marking Notes',330);a.draw_line((50,108),(545,108));line(a,127,'(a)');line(a,130,'Answer: x = 2',95);line(a,130,'Scale 10C',330);a.draw_line((50,270),(545,270));line(a,285,'(b)(i)');line(a,290,'Answer: 2x',95);line(a,290,'Scale 10C',330);a.draw_line((50,460),(545,460));line(a,475,'(ii)');line(a,490,'Current answer: 4',95);line(a,490,'Scale 10C',330)
 a=page(s);line(a,85,'Q2');line(a,85,'Model Solution - 30 Marks',95);line(a,110,'(a)');line(a,125,'Triangle solution',95);a.draw_polyline([fitz.Point(110,150),fitz.Point(240,150),fitz.Point(180,300),fitz.Point(110,150)]);
 if not missing:
  a=page(s);line(a,85,'Q2');line(a,85,'Model Solution - 30 Marks',95);line(a,110,'(b)');line(a,125,'Explanation',95)
 if combined:
  a=page(s);line(a,150,'Paper 2');line(a,220,'Paper 2 cover not part of Q2');a=page(s);line(a,70,'General notes on the marking - Paper 2');line(a,130,'Unrelated instructions');a=page(s);line(a,70,'Model Solutions & Marking Notes - Paper 2');line(a,100,'Q1');line(a,125,'(a)');line(a,140,'WRONG COMPONENT',95)
 s.save(root/'scheme.pdf');s.close()
 return root/'paper.pdf',root/'scheme.pdf'

class Blind(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
 def tearDown(self):self.tmp.cleanup()
 def run_pair(self,**kwargs):
  p,s=make_pair(self.root,**kwargs);return run(p,s,self.root/'out',120)
 def test_entire_hierarchy_and_pairing(self):
  r=self.run_pair();self.assertEqual(r['rootKeys'],['Q1','Q2']);self.assertEqual(r['summary']['leafQuestions'],5);self.assertEqual(r['summary']['groupQuestions'],3);self.assertEqual(r['summary']['schemePDFs'],8);self.assertTrue(r['sourceOnly']);self.assertFalse(r['publicationApproved']);self.assertEqual(r['issues'],[])
  by={x['key']:x for x in r['scopes']};self.assertEqual(by['Q1B']['children'],['Q1BI','Q1BII']);self.assertEqual(by['Q1']['members'],['Q1A','Q1BI','Q1BII']);self.assertEqual(by['Q1BII']['externalDependencies'][0]['from'],'Q1BI');self.assertEqual(by['Q1BII']['externalDependencies'][0]['resultCandidate']['text'],'2x');self.assertTrue(by['Q1BII']['candidateResultPreview']);self.assertIsNone(by['Q1B']['candidateResultPreview']);self.assertEqual(by['Q1B']['externalDependencies'],[]);self.assertEqual(by['Q1']['externalDependencies'],[])
  self.assertTrue(by['Q1BII']['contextRegions']);self.assertEqual(by['Q2']['questionRegions'][-1]['page'],5);self.assertNotIn(6,[a['page'] for a in by['Q2']['questionRegions']]);self.assertEqual(by['Q2B']['schemeRegions'][0]['page'],5)
  for s in r['scopes']:
   for kind in ('question','scheme'):
    f=self.root/'out'/s[kind+'File'];self.assertEqual(digest(f.read_bytes()),s[kind+'PdfSha256']);
    with fitz.open(f) as d:self.assertTrue(all(p.get_images() for p in d));self.assertTrue(all(not p.get_text().strip() for p in d))
  with zipfile.ZipFile(self.root/'out/review.zip') as z:self.assertIn('originals/paper.pdf',z.namelist());self.assertIn('questions/Q1BII.pdf',z.namelist());self.assertIn('report.json',z.namelist())
 def test_combined_scheme(self):
  r=self.run_pair(combined=True);self.assertEqual(r['paperComponent'],'1');self.assertEqual(r['schemeRootKeys'],['Q1','Q2']);self.assertTrue(all(a['page']<6 for s in r['scopes'] for a in s['schemeRegions']))
 def test_missing_scheme_leaf_not_guessed(self):
  r=self.run_pair(missing=True);q=next(s for s in r['scopes'] if s['key']=='Q2B');self.assertIsNone(q['schemeFile']);self.assertIn('scheme-unmatched',q['flags'])
 def test_wrong_year(self):
  r=self.run_pair(year=2024);self.assertIn('source-year-mismatch',r['issues']);self.assertEqual(r['summary']['schemePDFs'],0)
 def test_overwrite_refused(self):
  p,s=make_pair(self.root);(self.root/'out').mkdir();self.assertRaises(ValueError,run,p,s,self.root/'out',120)
 def test_no_heading(self):
  p,s=make_pair(self.root);d=fitz.open();a=page(d);line(a,80,'Unstructured essay text');d.save(self.root/'bad.pdf');d.close();self.assertRaises(ValueError,run,self.root/'bad.pdf',s,self.root/'out',120);self.assertFalse((self.root/'out').exists())
 def test_shared_unit(self):
  p,s=make_pair(self.root);d=fitz.open();a=page(d);line(a,80,'Q1');line(a,100,'(a)');line(a,120,'Answer: 2',95);line(a,180,'(b)');line(a,205,'Combined answers',95);a=page(d);line(a,80,'Q2');line(a,110,'(a)');line(a,210,'(b)');d.save(self.root/'shared.pdf');d.close();r=run(p,self.root/'shared.pdf',self.root/'out',120);by={x['key']:x for x in r['scopes']};self.assertEqual(by['Q1BI']['schemeMatch'],'shared-marking-unit-candidate');self.assertIsNone(by['Q1BII']['externalDependencies'][0]['reviewFile'])
 def test_repeated_root_ambiguity(self):
  d=fitz.open();a=page(d);line(a,80,'Q1');line(a,130,'(a)');line(a,300,'Q2');line(a,330,'(a)');a=page(d);line(a,80,'Q1');line(a,130,'(a)');n,_,issues,_,_=detect(inspect(d),True);d.close();self.assertEqual(n,{});self.assertIn('scheme-component-ambiguous',issues)
 def test_no_unreviewed_answer_inserted(self):
  r=self.run_pair();q=next(x for x in r['scopes'] if x['key']=='Q1BII');self.assertEqual(q['externalDependencies'][0]['status'],'needs-review');self.assertTrue(q['externalDependencies'][0]['reviewFile']);
  with fitz.open(self.root/'out'/q['candidateResultPreview']) as d:self.assertIn('From Q1BI: 2x',d[0].get_text());self.assertNotIn('Scale',d[0].get_text())
  self.assertIn('standalone-prerequisite-needs-review',str(q['flags']))

 def test_wrong_level(self):
  p,s=make_pair(self.root)
  with fitz.open(s) as d:
   page=d[0];r=page.search_for('Higher Level')[0];page.add_redact_annot(r,fill=(1,1,1));page.apply_redactions();line(page,230,'Ordinary Level');d.save(self.root/'wronglevel.pdf')
  r=run(p,self.root/'wronglevel.pdf',self.root/'out',120);self.assertIn('source-level-mismatch',r['issues']);self.assertEqual(r['summary']['schemePDFs'],0)
 def test_no_invented_answer_when_unlabelled(self):
  p,s=make_pair(self.root)
  with fitz.open(s) as d:
   page=d[2];r=page.search_for('Answer: 2x')[0];page.add_redact_annot(r,fill=(1,1,1));page.apply_redactions();line(page,290,'f(x) = 2x',95);d.save(self.root/'unlabelled.pdf')
  r=run(p,self.root/'unlabelled.pdf',self.root/'out',120);q=next(x for x in r['scopes'] if x['key']=='Q1BII');self.assertIsNone(q['candidateResultPreview']);self.assertIsNone(q['externalDependencies'][0]['resultCandidate']);self.assertTrue(q['externalDependencies'][0]['reviewFile'])
 def test_gapped_numbering_is_flagged(self):
  d=fitz.open();a=page(d);line(a,70,'Question 1 (30 marks)');line(a,100,'(a) Answer the question');line(a,300,'Question 3 (30 marks)');line(a,350,'(a) Answer the question');n,roots,issues,_,_=detect(inspect(d));d.close();self.assertEqual(roots,['Q1','Q3']);self.assertIn('nonconsecutive-root:Q1->Q3',issues)

if __name__=='__main__':unittest.main()
