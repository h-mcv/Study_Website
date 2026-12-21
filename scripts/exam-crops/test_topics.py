import unittest
from types import SimpleNamespace
from topics import classify, section_map


class TopicTests(unittest.TestCase):
    def test_normalization_and_evidence(self):
        hit=classify('physics','An opƟcal fibre','')
        self.assertEqual(hit['Optics'],{'source':'prompt','phrase':'optical fibre'})

    def test_priority_and_isolation(self):
        self.assertEqual(classify('biology','Calculate X.',''),{})
        self.assertEqual(classify('physics','Find the current.','A voltage is applied.')['Electricity']['source'],'prompt')
        self.assertEqual(classify('biology','Name A.','The alimentary canal.')['Digestion']['source'],'context')
        self.assertNotIn('Modern physics',classify('chemistry','An electron.',''))

    def test_sections_need_headings(self):
        def pg(text):
            return SimpleNamespace(rows=[SimpleNamespace(text=text)])
        sections=section_map([pg('Answer questions from Section I'),pg('SECTION I – PHYSICS'),
                              pg('2. Find the velocity'),pg('SECTION II – CHEMISTRY')])
        self.assertEqual(sections,{1:'physics',2:'physics',3:'chemistry'})
        self.assertEqual(classify('physics and chemistry','A proton',''),{})

    def test_non_matches(self):
        self.assertFalse(classify('business','Discharge the capacitor.',''))
        self.assertFalse(classify('biology','Answer any five questions.',''))
        self.assertFalse(classify('chemistry','The phone is placed on a bench.',''))

    def test_multiple_candidates(self):
        self.assertEqual(set(classify('business','A merger with a global business.','')),
                         {'Ownership and growth','International business'})

    def test_context_switch(self):
        self.assertEqual(list(classify('economics','Explain the multiplier.','Foreign tourists.')),['Macroeconomics'])
        self.assertEqual(list(classify('economics','Explain public infrastructure.','Access to cash.')),['Public finance'])
        self.assertEqual(list(classify('biology','Identify a variable from the investigation.','Seed germination.')),['Scientific method'])
        self.assertIn('Plant responses',classify('biology','Describe the result.','Investigate IAA growth regulators.'))

    def test_shared_experiment(self):
        setup='Rate of reaction. The balanced chemical equation follows.'
        self.assertEqual(list(classify('chemistry','Plot volume against time.',setup)),['Rates of reaction'])
        self.assertIn('Chemical formulas and equations',classify('chemistry','Write a balanced equation.',setup))

    def test_older_scheme_columns(self):
        from subjects import number
        page=SimpleNamespace(width=600,height=800)
        def detect(first,text,y=48):
            return number(SimpleNamespace(x=48,y=y,first=first,text=text),page,'economics',True)
        self.assertEqual(detect('2.','2. (a)',350),2)
        self.assertIsNone(detect('2','2 marks',350))
        self.assertEqual(detect('(a)','(a) Question 12'),12)
        self.assertIsNone(detect('(a)','(a) Question 12 continues'))

    def test_economics_industry_is_not_the_concept(self):
        for prompt, topic in [('Retailers experience diseconomies of scale.', 'Costs and production'),
                              ('Explain diminishing marginal returns.', 'Costs and production'),
                              ('Discuss food waste.', 'Sustainability'),
                              ('Find marginal utility.', 'Consumer behaviour')]:
            self.assertEqual(list(classify('economics', prompt, 'World exports.')), [topic])
