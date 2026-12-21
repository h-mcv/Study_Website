import copy, json, tempfile, unittest
from pathlib import Path
import fitz
from crop_export import SourceStore,run,digest
from hierarchy_export import resolve_groups,expand

class HierarchyTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
  self.pf='lc/maths/2026/paper-test.pdf';self.sf='lc/maths/2026/scheme-test.pdf'
  def make(path):
   p=self.root/path;p.parent.mkdir(parents=True,exist_ok=True)
   with fitz.open() as d:
    page=d.new_page(width=400,height=400)
    for i,c in enumerate([(1,0,0),(0,1,0),(0,0,1)]):
     page.draw_rect(fitz.Rect(0,i*100,400,(i+1)*100),color=None,fill=c)
    d.save(p)
   return digest(p.read_bytes())
  self.ph=make(self.pf);self.sh=make(self.sf)
  r=lambda t,b:{'page':1,'rect':[0,t,100,b]}
  ctx={**r(0,5),'sourceFile':self.pf,'sourceSha256':self.ph}
  plan={'paperFile':self.pf,'paperSha256':self.ph,'schemeFile':self.sf,'schemeSha256':self.sh,'questions':[
   {'key':'Q3A','question':[r(0,25)],'scheme':[r(0,25)],'topics':['a']},
   {'key':'Q3BI','question':[r(25,50)],'scheme':[r(25,50)],'topics':['b']},
   {'key':'Q3BII','question':[r(50,75)],'scheme':[r(50,75)],'sharedContext':[ctx],'dependencies':['Q3BI'],'topics':['b','c']} ]}
  self.crops=self.root/'crops';run([plan],SourceStore(archive=self.root),self.crops,144)
  self.plan={'papers':[{'paperFile':self.pf,'paperSha256':self.ph,'groups':[{'key':'Q3B','children':['Q3BI','Q3BII']},{'key':'Q3','children':['Q3A','Q3B']}],'providedResults':[{'for':'Q3BII','from':'Q3BI','text':'x = 2','source':'fixture scheme','review':'fixture reviewed'}]}]}
 def tearDown(self): self.tmp.cleanup()
 def call(self):
  out=self.root/'expanded';r=expand(self.crops,self.plan,out);return out,r,{s['key']:s for s in r['papers'][0]['scopes']}
 def test_all_layers_and_no_internal_answer_leak(self):
  out,r,rows=self.call();self.assertEqual((r['leafPairs'],r['groupPairs'],r['providedResultScopes']),(3,2,1))
  self.assertEqual(rows['Q3B']['members'],['Q3BI','Q3BII']);self.assertEqual(rows['Q3']['members'],['Q3A','Q3BI','Q3BII']);self.assertEqual(rows['Q3']['topics'],['a','b','c'])
  for k in ('Q3BI','Q3B','Q3'):
   self.assertEqual(rows[k]['providedResults'],[])
   with fitz.open(out/rows[k]['questionFile']) as d:self.assertEqual(''.join(p.get_text() for p in d),'')
  with fitz.open(out/rows['Q3BII']['questionFile']) as d:self.assertIn('x = 2',d[0].get_text())
  self.assertFalse(r['automaticMarkingReady'])
 def test_group_reassembles_original_positions_and_dedups_context(self):
  out,r,rows=self.call();q=rows['Q3'];self.assertEqual(len(q['questionLayout']),3)
  with fitz.open(out/q['questionFile']) as d:
   self.assertEqual(len(d),1);self.assertEqual(tuple(d[0].rect),(0,0,400,300));pix=d[0].get_pixmap()
   for y,c in [(50,(255,0,0)),(150,(0,255,0)),(250,(0,0,255))]:self.assertEqual(pix.pixel(200,y),c)
 def test_missing_expected_child_blocks_group(self):
  self.plan['papers'][0]['groups'][0]['children'].append('Q3BIII')
  with self.assertRaisesRegex(ValueError,'Missing expected child'):self.call()
  self.assertFalse((self.root/'expanded').exists())
 def test_cycle_rejected(self):
  with self.assertRaisesRegex(ValueError,'cycle'):resolve_groups({},[{'key':'Q1','children':['Q2']},{'key':'Q2','children':['Q1']}])
 def test_duplicate_child_and_parent_rejected(self):
  with self.assertRaises(ValueError):resolve_groups({'Q1A':{}},[{'key':'Q1','children':['Q1A','Q1A']}])
  with self.assertRaisesRegex(ValueError,'Multiple parents'):resolve_groups({'Q1A':{}},[{'key':'Q1','children':['Q1A']},{'key':'Q2','children':['Q1A']}])
 def test_unrelated_answer_rejected(self):
  self.plan['papers'][0]['providedResults'][0]['from']='Q3A'
  with self.assertRaisesRegex(ValueError,'Unverified or unrelated'):self.call()
 def test_missing_prerequisite_flagged_not_invented(self):
  self.plan['papers'][0]['providedResults']=[];out,r,rows=self.call()
  self.assertEqual(rows['Q3BII']['standaloneDependencyStatus'],'needs-review');self.assertEqual(rows['Q3']['standaloneDependencyStatus'],'recorded-dependencies-covered');self.assertEqual(r['providedResultScopes'],0)
 def test_source_hash_mismatch(self):
  self.plan['papers'][0]['paperSha256']='0'*64
  with self.assertRaisesRegex(ValueError,'Hierarchy source mismatch'):self.call()
 def test_tampered_crop_rejected(self):
  p=next(self.crops.rglob('Q3BI.pdf'));p.write_bytes(p.read_bytes()+b'changed')
  with self.assertRaisesRegex(ValueError,'Crop hash mismatch'):self.call()
 def test_shared_marking_region_only_once(self):
  r=json.loads((self.crops/'report.json').read_text());q=r['papers'][0]['questions'];a,b=q[1],q[2]
  for field in ('schemeFile','schemePdfSha256','schemeRegions','schemeLayout'):b[field]=a[field]
  (self.crops/'report.json').write_text(json.dumps(r));out,_,rows=self.call()
  self.assertEqual(len(rows['Q3B']['schemeLayout']),1)

if __name__=='__main__':unittest.main()
