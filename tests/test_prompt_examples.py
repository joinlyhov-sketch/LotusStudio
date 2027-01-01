"""Keep the published copy-and-paste examples in sync with the offline story engine."""
from pathlib import Path
import re
import unittest

from studio.bridge import respond
from studio.project import ProjectError


class PromptExampleTests(unittest.TestCase):
    def test_offline_examples(self):
        guide = (Path(__file__).resolve().parents[1] / "prompts" / "TEST_VIDEOS.md").read_text(encoding="utf-8")
        cases = re.findall(r"^## [0-9]{2} · .*?^```text\n(.*?)\n```", guide, re.M | re.S)
        self.assertEqual(len(cases), 5)
        sections = re.split(r"^## [0-9]{2} · ", guide, flags=re.M)[1:]
        templates = ["lantern-lake", "neon-market", "cafe-conversation", "golden-village", "golden-village"]
        for index, (template, section, script) in enumerate(zip(templates, sections, cases)):
            with self.subTest(template=template, example=index+1):
                seconds = int(re.search(r"Duration in seconds — (\d+)", section)[1])
                brief = re.search(r"Scene prompt — (.+)", section)[1]
                result = respond({"op": "story", "template": template, "seconds": seconds,
                                  "script": script, "brief": brief})
                self.assertEqual(result["frames"], seconds * result["project"]["fps"])
                self.assertEqual(len(result["shots"]), len(script.splitlines()))
                self.assertEqual(len(result["project"]["scenes"]), 3 if index == 4 else 1)
                self.assertEqual([row["text"] for row in result["shots"]],
                                 [line.split(": ", 1)[1] for line in script.splitlines()])

    def test_object_placeholder_requires_story_prefix(self):
        guide = (Path(__file__).resolve().parents[1] / "prompts" / "TEST_VIDEOS.md").read_text(encoding="utf-8")
        section = guide.split("## Make your own reusable opening")[1]
        prefix, ending = re.findall(r"```text\n(.*?)\n```", section, re.S)[:2]
        request = {"op": "story", "template": "golden-village", "seconds": 10,
                   "script": prefix + "\n" + ending, "brief": "village, comic cuts"}
        with self.assertRaises(ProjectError):
            respond(request)
        request["script"] = request["script"].replace("{topic}", "កាបូប")
        result = respond(request)
        self.assertEqual(len(result["shots"]), 4)
        self.assertIn("កាបូប", result["shots"][0]["text"])
