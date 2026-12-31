import unittest
import json
from pathlib import Path
from studio.__main__ import timeline, srt


class ProjectTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path("examples/market.json").read_text(encoding="utf-8"))
        self.shot = self.data["scenes"][0]["shots"][0]

    def test_boundaries(self):
        rows = timeline(self.data)
        self.assertEqual([(a,b) for a,b,_ in rows], [(0,48),(48,108),(108,144)])
        captions = srt(rows, 24)
        self.assertIn("00:00:04,500 --> 00:00:06,000", captions)
        self.assertIn("សុខា", captions)

    def test_invalid(self):
        for field, value in [("frames", False), ("frames", -1), ("id","return"),
                             ("text","a\nb"), ("camera","unexpected")]:
            with self.subTest(field=field, value=value):
                old = self.shot[field]
                self.shot[field] = value
                with self.assertRaises(ValueError):
                    timeline(self.data)
                self.shot[field] = old

    def test_empty(self):
        self.data["scenes"] = []
        with self.assertRaises(ValueError):
            timeline(self.data)
