"""Offline batch checkpoints and Junior Cycle layout regressions."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import fitz
import bank
from blind_pilot import Node, inspect
from subjects import numbered_questions
from test_blind_pilot import page,line


class BankTests(unittest.TestCase):
    def test_existing_pair_after_interrupt_and_changed_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            papers=root/'papers'
            schemes=root/'schemes'
            out=root/'batch'
            paper=papers/'lc/maths/2025/paper-paper-one-higher-level-ev.pdf'
            scheme=schemes/'lc/mathematics/2025/LC003ALP000EV.pdf'
            for file in (paper,scheme):
                file.parent.mkdir(parents=True)
                file.write_bytes(file.name.encode())
            self.assertEqual(list(bank.inventory(papers,schemes)),[(paper,[scheme])])
            # Simulate termination after the atomic pair rename but before the checkpoint.
            with patch.object(bank,'ProcessPoolExecutor',side_effect=KeyboardInterrupt):
                with self.assertRaises(KeyboardInterrupt):
                    bank.batch(out,1,None,papers,schemes)
            key=json.loads((out/'pending.json').read_text())[0]['key']
            folder=out/'pairs'/key
            folder.mkdir(parents=True)
            bank.save(folder/'report.json',dict(paperSha256=bank.sha(paper),schemeSha256=bank.sha(scheme),
                                               summary=dict(schemePDFs=1)))
            bank.batch(out,1,None,papers,schemes)
            self.assertFalse(json.loads((out/'inventory.json').read_text())[0]['reason'])
            with patch.object(bank,'ProcessPoolExecutor',side_effect=KeyboardInterrupt):
                bank.batch(out,1,None,papers,schemes)
                scheme.write_bytes(b'changed')
                with self.assertRaises(KeyboardInterrupt):
                    bank.batch(out,1,None,papers,schemes)
            self.assertNotEqual(json.loads((out/'pending.json').read_text())[0]['key'],key)
            self.assertEqual(json.loads((out/'inventory.json').read_text())[0]['key'],key)

    def test_intermediate_writing_space_and_header(self):
        with fitz.open() as doc:
            page(doc)
            for i in range(1,15):
                if i==11:
                    line(page(doc),60,'Additional writing space')
                p=page(doc)
                p.draw_rect((55,75,535,110),fill=(.8,.8,.8))
                line(p,100,f'Q{i} Marks',65)
            nodes,roots,*_=numbered_questions(inspect(doc),'science',True,Node)
            self.assertEqual(len(roots),14)
            self.assertEqual(nodes['Q10'].end[0],10)
            self.assertLess(nodes['Q11'].start[1],75)
