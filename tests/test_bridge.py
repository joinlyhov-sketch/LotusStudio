import json
from pathlib import Path
import subprocess
import sys
import unittest

from studio.project import srt, timeline


class BridgeTests(unittest.TestCase):
    def setUp(self):
        self.source = Path("examples/market.json").read_text(encoding="utf-8")
        self.project = json.loads(self.source)

    def request(self, **body):
        return self.run_bridge(json.dumps(body, ensure_ascii=False).encode("utf-8"))

    def run_bridge(self, body):
        result = subprocess.run(
            [sys.executable, "-m", "studio.bridge"], input=body, capture_output=True, check=True, timeout=5
        )
        self.assertEqual(result.stderr, b"")
        return json.loads(result.stdout)

    def test_edit_round_trip_and_srt(self):
        original = self.request(op="open", source=self.source)
        self.assertTrue(original["ok"])
        self.assertEqual(original["frames"], 144)
        self.project["scenes"][0]["shots"][0]["frames"] = 72
        saved = self.request(op="save", project=self.project)
        reopened = self.request(op="open", source=saved["source"])
        self.assertEqual(reopened["project"], self.project)
        self.assertEqual(reopened["frames"], 168)
        self.assertEqual([(r["start"], r["end"]) for r in reopened["shots"]],
                         [(0, 72), (72, 132), (132, 168)])
        exported = self.request(op="srt", project=reopened["project"])["captions"]
        self.assertIn("00:00:03,000 --> 00:00:05,500", exported)
        self.assertIn("00:00:05,500 --> 00:00:07,000", exported)
        self.assertIn("សួស្តី អ្នកទាំងអស់គ្នា។", exported)

    def test_invalid_project_and_request(self):
        shot = self.project["scenes"][0]["shots"][0]
        shot["id"] = "stall"
        self.assertIn("Duplicate ID stall", self.request(op="validate", project=self.project)["message"])
        shot["id"] = "arrival"
        shot["frames"] = ""
        error = self.request(op="srt", project=self.project)
        self.assertEqual((error["code"], error["shotId"], error["field"]),
                         ("invalid_project", "arrival", "frames"))
        self.assertEqual(self.request(op="open", source='{"version":1,"version":1}')["code"], "invalid_json")
        self.assertEqual(self.request(op="open", source='{"version":3}')["code"], "unsupported_version")
        self.assertEqual(self.request(op="open", source='{"version":')["code"], "invalid_json")
        self.assertEqual(self.run_bridge(b"\xff")["code"], "invalid_encoding")
        self.assertEqual(self.request(op=["validate"], project=self.project)["code"], "invalid_request")
        self.assertEqual(self.request(op="validate", project=self.project, extra=True)["code"], "invalid_request")

    def test_absolute_boundaries_at_supported_rates(self):
        for fps, one, two, three in [(24, 42, 83, 125), (25, 40, 80, 120), (30, 33, 67, 100)]:
            with self.subTest(fps=fps):
                self.project["fps"] = fps
                for scene in self.project["scenes"]:
                    for shot in scene["shots"]:
                        shot["frames"] = 1
                captions = srt(timeline(self.project), fps)
                self.assertIn(f"00:00:00,{one:03} --> 00:00:00,{two:03}", captions)
                self.assertIn(f"00:00:00,{two:03} --> 00:00:00,{three:03}", captions)

    def test_one_hour_limit(self):
        self.project["scenes"] = [{"id": "scene", "shots": [
            {"id": f"shot-{i}", "frames": 24 * 120, "camera": "wide", "text": "ខ្មែរ"}
            for i in range(30)
        ]}]
        self.assertEqual(timeline(self.project)[-1][1], 24 * 3600)
        self.project["scenes"][0]["shots"].append({"id": "extra", "frames": 1, "camera": "wide", "text": "ខ្មែរ"})
        with self.assertRaisesRegex(ValueError, "one hour"):
            timeline(self.project)
