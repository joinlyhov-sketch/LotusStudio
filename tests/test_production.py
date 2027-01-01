import json
import subprocess
import sys
from pathlib import Path
import tempfile
import unittest
import wave

from studio.media import intake, wav_frames
from studio.processes import job_lease
from studio.production import migrate, used_assets
from studio.project import ProjectError, validate_project
from studio.render import run, write_json, voice_envelope
from studio.stories import fixture_story


class ProductionTests(unittest.TestCase):
    def setUp(self):
        self.original = json.loads(Path("examples/market.json").read_text(encoding="utf-8"))
        self.project = migrate(self.original)

    def test_migration_and_shared_cast(self):
        self.assertEqual(self.original["version"], 1)
        self.assertEqual(migrate(self.project), self.project)
        self.assertEqual(len(self.project["assets"]), 3)
        self.project["cast"][0]["clothing"] = "ochre"
        by_id = {member["id"]: member for member in self.project["cast"]}
        for scene in self.project["scenes"]:
            for shot in scene["shots"]:
                self.assertEqual(by_id[shot["design"]["cast"][0]]["clothing"], "ochre")
        self.assertEqual(validate_project(self.project)["frames"], 144)
        self.project["cast"][0]["model"] = "missing"
        with self.assertRaisesRegex(ProjectError, "Missing model"):
            validate_project(self.project)

    def test_offline_story_uses_exact_length(self):
        story = fixture_story("lost-basket", 9)
        self.assertEqual(validate_project(story)["frames"], 216)
        self.assertEqual(story["title"], "កន្ត្រកដែលបាត់")
        for template, length in [("../market", 5), ("market", 361), ("market", True)]:
            with self.subTest(template=template, length=length), self.assertRaises(ProjectError):
                fixture_story(template, length)

    def test_voice_intake_retime_and_missing_file(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            voice = directory / "voice.wav"
            with wave.open(str(voice), "wb") as output:
                output.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
                output.writeframes(bytes(2 * 120000))
            imported = intake(voice, directory, "voice", "QA", "Original test signal", 24)
            asset = imported["asset"]
            self.assertEqual(imported["requiredFrames"], 60)
            self.assertEqual(wav_frames(directory / asset["path"], 30), 75)
            self.project["assets"].append(asset)
            self.project["profiles"].append({"id": "reader", "name": "Reader", "language": "km"})
            first = self.project["scenes"][0]["shots"][0]
            first["voice"] = {"asset": asset["id"], "profile": "reader"}
            self.assertEqual(validate_project(self.project)["shots"][1]["start"], 48)
            first["frames"] = 60
            self.assertEqual(validate_project(self.project)["shots"][1]["start"], 60)
            self.assertEqual(used_assets(self.project), [asset])
            (directory / asset["path"]).unlink()
            write_json(directory / "project.json", self.project)
            self.assertFalse(run(directory, directory, "unavailable-blender", "draft"))
            self.assertIn("Missing local voice asset", json.loads((directory / "status.json").read_text())["message"])

    def test_blender_absent_and_cancel_state(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            write_json(directory / "project.json", self.project)
            self.assertFalse(run(directory, directory, "lotus-blender-missing", "draft"))
            status = json.loads((directory / "status.json").read_text())
            self.assertEqual(status["status"], "failed")
            self.assertIn("Blender is unavailable", status["message"])
            (directory / "cancel").touch()
            self.assertFalse(run(directory, directory, "lotus-blender-missing", "draft"))
            self.assertEqual(json.loads((directory / "status.json").read_text())["status"], "cancelled")

    def test_worker_lease_released_after_close(self):
        with tempfile.TemporaryDirectory() as temp:
            probe = [sys.executable, "-m", "studio.processes", temp]
            with job_lease(temp) as acquired:
                self.assertTrue(acquired)
                self.assertEqual(subprocess.run(probe, timeout=5).returncode, 0)
            self.assertEqual(subprocess.run(probe, timeout=5).returncode, 1)


class CartoonTests(unittest.TestCase):
    def test_dialogue_template_and_invalid_speaker(self):
        project = fixture_story("cartoon-conversation", 7)
        self.assertEqual(validate_project(project)["frames"], 168)
        self.assertEqual(migrate(project), project)
        shot = project["scenes"][0]["shots"][0]
        shot["design"]["speaker"] = "absent"
        with self.assertRaisesRegex(ProjectError, "speaker present"):
            validate_project(project)
        shot["design"]["speaker"] = None
        shot["design"]["expression"] = "unsupported"
        with self.assertRaisesRegex(ProjectError, "expression"):
            validate_project(project)

    def test_voice_energy_stops_at_silence_and_end(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "voice.wav"
            with wave.open(str(path), "wb") as output:
                output.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
                output.writeframes((10000).to_bytes(2, "little", signed=True) * 2000 + bytes(4000))
            levels = voice_envelope(path, 24, 3)
            self.assertGreater(levels[0], .5)
            self.assertEqual(levels[1:], [0, 0])
