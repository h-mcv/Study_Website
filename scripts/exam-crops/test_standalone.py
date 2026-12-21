import unittest
from standalone import marking_cells, maths_chain


class PracticeTests(unittest.TestCase):
    def setUp(self):
        self.parts=[dict(key=k,parent='Q1',children=[],flags=[],externalDependencies=[],
                         schemeFile='scheme.pdf',schemeRegions=[1],markingUnitMembers=['Q1A','Q1B'],
                         schemeMatch='shared-marking-unit-candidate') for k in ('Q1A','Q1B')]
        self.parts[1]['externalDependencies']=[{'from':'Q1A'}]
        self.nodes={s['key']:s for s in self.parts}
        self.nodes['Q1']={'children':['Q1A','Q1B']}

    def test_cells(self):
        self.assertEqual(marking_cells(self.parts),self.parts[:1])
        self.assertIsNone(marking_cells(self.parts[1:]))
        self.parts[1]['schemeRegions']=[2]
        self.assertIsNone(marking_cells(self.parts))

    def test_chain(self):
        self.assertEqual(maths_chain(self.parts[1],self.nodes),self.parts)
        self.parts[0]['externalDependencies']=[{'from':'Q1B'}]
        self.assertIsNone(maths_chain(self.parts[1],self.nodes))

    def test_block_cut(self):
        self.parts[1]['flags']=['scheme:possible-text-cut:page-2']
        self.assertIsNone(marking_cells(self.parts))
