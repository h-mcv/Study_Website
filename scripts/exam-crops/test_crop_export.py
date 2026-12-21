import copy, json, tempfile, unittest, zipfile
from pathlib import Path
import fitz
from crop_export import SourceStore,run,digest,regions,export_pdf,from_index

class CropTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
  self.pf='lc/maths/2026/paper-test.pdf';self.sf='lc/maths/2026/scheme-test.pdf'
  def make(path, label):
   p=self.root/path;p.parent.mkdir(parents=True,exist_ok=True)
   d=fitz.open()
   for i in range(2):
    page=d.new_page(width=200,height=300)
    page.draw_rect(fitz.Rect(0,0,200,150),color=None,fill=(1,0,0));page.draw_rect(fitz.Rect(0,150,200,300),color=None,fill=(0,0,1));page.insert_text((20,30),label+' '+str(i));page.insert_text((20,180),'OTHER')
   d.save(p);d.close();return digest(p.read_bytes())
  self.ph=make(self.pf,'QUESTION');self.sh=make(self.sf,'SCHEME')
  r={'page':1,'rect':[0,0,100,50]}
  self.plan={'paperFile':self.pf,'paperSha256':self.ph,'schemeFile':self.sf,'schemeSha256':self.sh,'questions':[{'key':'Q1A','question':[r,{'page':2,'rect':[0,50,100,100]}],'scheme':[r],'topics':['test']}]}
 def tearDown(self): self.tmp.cleanup()
 def call(self,plan=None,out='result'):
  return run([plan or self.plan],SourceStore(archive=self.root),self.root/out,144)
 def test_export_pair_multi_page_color_and_no_hidden_text(self):
  report=self.call();q=report['papers'][0]['questions'][0]
  self.assertFalse(report['automaticMarkingReady']);self.assertEqual(report['questionPairs'],1)
  with fitz.open(self.root/'result'/q['questionFile']) as d:
   self.assertEqual(d.page_count,2);self.assertEqual((d[0].rect.width,d[0].rect.height),(200,150));self.assertEqual(d[0].get_text(),'');self.assertEqual(d[0].get_pixmap().pixel(150,90),(255,0,0));self.assertEqual(d[1].get_pixmap().pixel(150,90),(0,0,255))
  self.assertTrue((self.root/'result'/q['schemeFile']).exists())
 def test_context_precedes_question(self):
  self.plan['questions'][0]['sharedContext']=[{'page':2,'rect':[0,50,100,100],'sourceFile':self.pf,'sourceSha256':self.ph}]
  r=self.call()['papers'][0]['questions'][0];self.assertEqual(r['contextPageCount'],1)
  with fitz.open(self.root/'result'/r['questionFile']) as d:self.assertEqual(d.page_count,3);self.assertEqual(d[0].get_pixmap().pixel(150,90),(0,0,255))
 def test_compact_context_combined_at_original_scale(self):
  self.plan['questions'][0]['sharedContext']=[{'page':2,'rect':[0,90,100,100],'sourceFile':self.pf,'sourceSha256':self.ph}]
  self.plan['questions'][0]['dependencies']=['Q0']
  r=self.call()['papers'][0]['questions'][0]
  self.assertEqual(r['contextRegionCount'],1);self.assertEqual(r['questionOutputPages'],2);self.assertTrue(r['dependencyReviewRequired'])
  self.assertEqual([x['outputPage'] for x in r['questionLayout']],[1,1,2]);self.assertEqual(r['questionLayout'][1]['rectPt'],[0,38,200,188])
  with fitz.open(self.root/'result'/r['questionFile']) as d:
   self.assertEqual(d.page_count,2);self.assertEqual(tuple(d[0].rect),(0,0,200,188));self.assertEqual(d[0].get_pixmap().pixel(150,10),(0,0,255));self.assertEqual(d[0].get_pixmap().pixel(150,34),(255,255,255));self.assertEqual(d[0].get_pixmap().pixel(150,90),(255,0,0))
 def test_multiple_compact_context_regions(self):
  self.plan['questions'][0]['sharedContext']=[{'page':2,'rect':[0,90,100,100],'sourceFile':self.pf,'sourceSha256':self.ph},{'page':1,'rect':[0,0,100,10],'sourceFile':self.pf,'sourceSha256':self.ph}]
  r=self.call()['papers'][0]['questions'][0]
  self.assertEqual(r['contextRegionCount'],2);self.assertEqual(r['contextPageCount'],1);self.assertEqual([x['outputPage'] for x in r['questionLayout']],[1,1,1,2]);self.assertEqual(r['questionLayout'][2]['rectPt'],[0,76,200,226])
 def test_compact_context_does_not_make_oversize_page(self):
  self.plan['questions'][0]['question']=[{'page':1,'rect':[0,0,100,95]}]
  self.plan['questions'][0]['sharedContext']=[{'page':2,'rect':[0,90,100,100],'sourceFile':self.pf,'sourceSha256':self.ph}]
  r=self.call()['papers'][0]['questions'][0];self.assertEqual(r['questionOutputPages'],2)
 def test_invalid_context_hash(self):
  self.plan['questions'][0]['sharedContext']=[{'page':1,'rect':[0,0,100,50],'sourceFile':self.pf,'sourceSha256':'0'*64}]
  with self.assertRaises(ValueError):self.call()
  self.assertFalse((self.root/'result').exists())
 def test_invalid_hash(self):
  self.plan['paperSha256']='0'*64
  with self.assertRaises(ValueError):self.call()
  self.assertFalse((self.root/'result').exists())
 def test_invalid_rectangles(self):
  for rect in ([1,0,0,50],[0,0,101,50],[0,0,float('nan'),50],[0,0,True,50]):
   with self.subTest(rect=rect),self.assertRaises(ValueError):regions([{'page':1,'rect':rect}],2)
 def test_invalid_page(self):
  for page in [0,3,True,1.5]:
   with self.subTest(page=page),self.assertRaises(ValueError):regions([{'page':page,'rect':[0,0,100,100]}],2)
 def test_missing_source(self):
  with self.assertRaises(ValueError):run([self.plan],SourceStore(),self.root/'result')
 def test_duplicate_question(self):
  self.plan['questions']*=2
  with self.assertRaises(ValueError):self.call()
  self.assertFalse((self.root/'result').exists())
 def test_unsafe_key(self):
  self.plan['questions'][0]['key']='../../bad'
  with self.assertRaises(ValueError):self.call()
 def test_no_overwrite(self):
  self.call()
  with self.assertRaises(ValueError):self.call()
 def test_packet_zip(self):
  z=self.root/'packet.zip'
  with zipfile.ZipFile(z,'w') as f:
   for p,h in [(self.pf,self.ph),(self.sf,self.sh)]:f.write(self.root/p,'pdf/'+h+'.pdf')
  self.assertEqual(run([self.plan],SourceStore(packets=z),self.root/'result',144)['questionPairs'],1)
 def test_rotated_page_matches_displayed_crop(self):
  with fitz.open(self.root/self.pf) as d:
   d[0].set_rotation(90);target=self.root/'rot.pdf';export_pdf(d,[{'page':1,'rect':[0,0,50,100]}],target,144)
   original=d[0].get_pixmap(dpi=144)
   with fitz.open(target) as o:
    px=o[0].get_pixmap(dpi=144);self.assertEqual(px.width,original.width//2);self.assertEqual(px.height,original.height);self.assertEqual(px.pixel(30,100),original.pixel(30,100))
 def test_plan_count(self):
  data=json.loads(Path(__file__).with_name('pilot-plan.json').read_text());self.assertEqual(sum(len(x['questions']) for x in data['papers']),19)
 def test_index_adaptor(self):
  q=self.plan['questions'][0];d=dict(self.plan,questions=[{'key':'Q1A','topics':['x'],'content':{'version':2,'question':{'sourceFile':self.pf,'sourceSha256':self.ph,'regions':q['question']},'scheme':{'sourceFile':self.sf,'sourceSha256':self.sh,'regions':q['scheme']}}},{'key':'Q2'}]);r=from_index(d);self.assertEqual(r['unavailable'],['Q2']);self.assertEqual(len(r['questions']),1)
if __name__=='__main__':unittest.main()
