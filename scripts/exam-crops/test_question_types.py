import unittest
from question_types import response_types


class ResponseTypes(unittest.TestCase):
    def test_multiple_commands(self):
        self.assertEqual(set(response_types('Define pressure and calculate its value.')),
                         {'Definition','Calculation'})

    def test_graph_and_diagram(self):
        self.assertEqual(list(response_types('Sketch a labelled graph.')), ['Graph'])
        self.assertEqual(list(response_types('Draw a circuit diagram.')), ['Diagram'])

    def test_parent_command(self):
        self.assertEqual(response_types('(b) the energy stored', 'Calculate:'), {'Calculation':'Calculate'})
        self.assertFalse(response_types('(b) the energy stored', 'Calculate the height.'))
        self.assertFalse(response_types('A list of words. The state of the gas.'))

    def test_definition(self):
        self.assertEqual(list(response_types('Explain the term liquidity.')), ['Definition'])
