import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import fitz

spec = importlib.util.spec_from_file_location("exam_inventory", Path(__file__).resolve().parents[1] / "scripts" / "exam_publishing_inventory.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


class InventoryTests(unittest.TestCase):
    def pdf(self):
        with fitz.open() as doc:
            p = doc.new_page(width=595, height=842)
            p.insert_text((55, 60), "Practice examination", fontsize=18)
            p.insert_text((55, 110), "Question 1. Original practice question.", fontsize=12)
            for y in (180, 203, 226):
                p.draw_line((55, y), (540, y), width=0.5)
            p.draw_rect(fitz.Rect(55, 270, 540, 340), width=0.8)
            p = doc.new_page(width=595, height=842)
            p.insert_text((55, 60), "Marking example", fontsize=12)
            return doc.tobytes()

    def test_extract_real_pdf_coordinates(self):
        b = self.pdf()
        result = mod.inspect_pdf(b, {"path": "fixture.pdf"})
        self.assertEqual(result["sha256"], mod.digest(b))
        self.assertEqual(result["page_count"], 2)
        self.assertEqual(result["pages"][0]["width"], 595)
        self.assertEqual(result["pages"][0]["height"], 842)
        self.assertIn("Question 1", result["pages"][0]["text"])
        spans = result["pages"][0]["spans"]
        self.assertTrue(any(s["font"] and s["size"] == 18 for s in spans))
        self.assertEqual(len(result["pages"][0]["horizontal_rule_candidates"]), 3)
        self.assertEqual(result["status"], "needs-review")
        self.assertTrue(any(i[0] == "re" for p in result["pages"][0]["vector_paths"] for i in p["items"]))
        json.dumps(result, allow_nan=False)

    def test_local_cache_and_safe_paths(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            b = self.pdf()
            mod.atomic(root / "fixture.pdf", b)
            self.assertEqual(mod.fetch("fixture.pdf", root, False), b)
            with self.assertRaises(FileNotFoundError):
                mod.fetch("missing.pdf", root, False)
            for path in ("../escape.pdf", "/absolute.pdf", r"a\..\b"):
                with self.assertRaises(ValueError):
                    mod.safe_path(path)

    def test_labels_are_candidates_not_approval(self):
        self.assertEqual(mod.label_meta({"label": "Marking Scheme - Higher Level Paper One", "file": "a.pdf"}), ("scheme", "higher", "paper 1"))
        self.assertEqual(mod.label_meta({"label": "Higher Level Paper 2", "file": "a.pdf"}), ("paper", "higher", "paper 2"))


if __name__ == "__main__":
    unittest.main()
