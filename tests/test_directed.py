"""Offline directed story and preview contract checks."""
from copy import deepcopy
from pathlib import Path
import tempfile
import unittest

from studio.bridge import respond
from studio.production import migrate, used_assets
from studio.project import ProjectError, validate_project
from studio.render import preview_timing, run, write_json
from studio.stories import fixture_story, isolate_shot, shot_preview


def layer(key, first, stop):
    return {"id": key, "start": first, "end": stop, "value": "សួស្តី", "kind": "text",
            "x": .1, "y": .2, "anchor": "top-left", "scale": .2, "opacity": .8,
            "motion": "sweep", "hidden": False, "z": 0}


class DirectedStoryTests(unittest.TestCase):
    def test_journey_groups_shots_without_retiming_dialogue(self):
        data = {"op": "story", "template": "cafe-conversation", "seconds": 11,
                "script": "A [happy,point]: មើល!\nB: នៅឯណា?\nសួស្តី!\nបាន។\nតោះ!"}
        result = respond({**data, "brief": "journey"})
        scenes = result["project"]["scenes"]
        self.assertEqual([s["id"] for s in scenes], ["golden-village", "neon-market", "lantern-lake"])
        original = fixture_story("golden-village", 11, data["script"])
        shots = [shot for scene in scenes for shot in scene["shots"]]
        self.assertEqual([s["frames"] for s in shots], [s["frames"] for s in original["scenes"][0]["shots"]])
        self.assertEqual(shots[0]["design"]["staging"][0]["action"], "point")
        for scene in scenes:
            self.assertEqual(scene["shots"][0]["camera"], "wide")
            self.assertTrue(all(s["design"]["environment"] == scene["id"] for s in scene["shots"]))
        with self.assertRaises(ProjectError):
            respond({**data, "brief": "journey, lake"})
        with self.assertRaises(ProjectError):
            respond({**data, "brief": "journey", "script": "too short"})

    def test_comedy_and_conversation_cuts(self):
        data = {"op": "story", "template": "neon-market", "seconds": 12, "script": ""}
        shots = respond({**data, "brief": "ភូមិ កំប្លែង"})["project"]["scenes"][0]["shots"]
        self.assertEqual(shots[1]["design"]["environment"], "golden-village")
        self.assertEqual(shots[1]["camera"], "close")
        self.assertEqual(shots[1]["design"]["staging"][0]["expression"], "surprised")
        shots = respond({**data, "brief": "shot reverse shot"})["project"]["scenes"][0]["shots"]
        self.assertTrue(all(s["design"]["focus"] == "speaker" for s in shots[1:]))

    def test_portrait_settings_are_bounded_and_portable(self):
        data = fixture_story("golden-village", 6)
        member = data["cast"][0]
        member["portrait"] = {"skin": "#A58272", "shirt": "#783dec", "hair": "#271a19",
                              "creator": "Artist", "permission": "Original art", "eyeSpacing": 42}
        self.assertEqual(migrate(data), data)
        for patch in [{"skin": "bad"}, {"hair": [0]}, {"permission": " "}, {"eyeSpacing": True},
                      {"eyeSpacing": 50}, {"file": "secret.jpg"}]:
            invalid = deepcopy(data)
            invalid["cast"][0]["portrait"].update(patch)
            with self.subTest(patch=patch), self.assertRaises(ProjectError):
                validate_project(invalid)
        member["model"] = "animal"
        with self.assertRaises(ProjectError):
            validate_project(data)

    def test_prompt_keeps_dialogue_directions_and_matches_listener(self):
        story = respond({"op": "story", "template": "cafe-conversation", "seconds": 5,
                         "brief": "ផ្សារយប់ ប្លង់ទូលាយ ភ្ញាក់ផ្អើល គ្រវីដៃ",
                         "script": "B [angry,point]: សួស្តី!\nA: សួស្តី!"})
        self.assertEqual(story["cues"], {"setting": "neon-market", "camera": "wide",
                                        "reaction": "surprised", "gesture": "wave"})
        self.assertEqual(story["frames"], 150)
        first, last = story["project"]["scenes"][0]["shots"]
        self.assertEqual([first["frames"], last["frames"]], [75, 75])
        self.assertEqual(last["camera"], "wide")
        listener, speaker = first["design"]["staging"]
        self.assertEqual((listener["action"], listener["expression"]), ("wave", "surprised"))
        self.assertEqual((speaker["id"], speaker["action"], speaker["expression"]), ("sophea", "point", "angry"))
        self.assertEqual(last["design"]["staging"][1]["expression"], "surprised")

    def test_prompt_can_direct_builtin_story(self):
        story = respond({"op": "story", "template": "neon-market", "seconds": 9,
                         "brief": "Boat on a lake, close, push in", "script": ""})
        self.assertEqual(story["frames"], 270)
        shots = story["project"]["scenes"][0]["shots"]
        self.assertEqual(len(shots), 6)
        for shot in shots:
            self.assertTrue(shot["text"])
            design = shot["design"]
            self.assertEqual((design["environment"], design["focus"], design["movement"]),
                             ("lantern-lake", "speaker", "push"))

    def test_invalid_scene_prompts(self):
        with self.assertRaises(ProjectError):
            respond({"op": "story", "template": "unknown", "seconds": 2, "brief": "boat", "script": ""})
        for brief in ("boat night market", "medium wide", "boathouse", "wave point", "boat" * 126, None):
            with self.subTest(brief=brief), self.assertRaises(ProjectError):
                respond({"op": "story", "template": "lantern-lake", "seconds": 2, "brief": brief, "script": ""})

    def test_directions_and_absolute_length(self):
        script = "B [surprised,point]: មើល!\n\nដារ៉ា [happy, walk]: សួស្តី!\nsophea: អរគុណ។"
        for name in ("cafe-conversation", "cartoon-conversation"):
            with self.subTest(template=name):
                result = respond({"op": "story", "template": name, "seconds": 7, "script": script})
                self.assertEqual(result["frames"], 168)
                shots = result["project"]["scenes"][0]["shots"]
                self.assertEqual([s["text"] for s in shots], ["មើល!", "សួស្តី!", "អរគុណ។"])
                self.assertEqual([s["design"]["speaker"] for s in shots], ["sophea", "dara", "sophea"])
                first, second = shots[0]["design"]["staging"]
                self.assertEqual((first["action"], first["expression"]), ("idle", "neutral"))
                self.assertEqual((second["action"], second["expression"]), ("point", "surprised"))
                walker = shots[1]["design"]["staging"][0]
                self.assertEqual((walker["action"], walker["pose"]), ("walk", "stand"))
                self.assertTrue(all(s["frames"] > 0 for s in shots))
                self.assertEqual(migrate(result["project"]), result["project"])

    def test_frame_limits_and_alternation(self):
        project = fixture_story("cafe-conversation", 300, "ខ" * 150 + "\nក\nគ")
        shots = project["scenes"][0]["shots"]
        self.assertEqual([s["design"]["speaker"] for s in shots], ["dara", "sophea", "dara"])
        self.assertEqual([s["frames"] for s in shots], [2880, 2160, 2160])
        self.assertEqual(validate_project(project)["frames"], 7200)
        project = fixture_story("cafe-conversation", 1, "\n".join(["ក"] * 24))
        self.assertEqual([s["frames"] for s in project["scenes"][0]["shots"]], [1] * 24)

    def test_script_rejected_before_review(self):
        for script, seconds in [("C: text", 4), ("B [upset,talk]: text", 4), ("A [happy,fly]: text", 4),
                                ("B: ", 3), ("A [happy]: <bad>", 4), ("A: text", 121),
                                ("text\n" * 25, 1), ("text\n" * 61, 20), ("B [happy,walk,run]: text", 3)]:
            with self.subTest(script=script), self.assertRaises(ProjectError):
                fixture_story("cafe-conversation", seconds, script)

    def test_strict_directions_and_legacy_compatibility(self):
        project = fixture_story("cafe-conversation", 6)
        for changes in [{"id": "absent"}, {"extra": True}, {"pose": "jump"}, {"x": True}, {"scale": 1.6},
                        {"facing": 46}, {"depth": -2}, {"expression": "shy"}, {"action": "walk", "pose": "sit"}]:
            draft = deepcopy(project)
            draft["scenes"][0]["shots"][0]["design"]["staging"][0].update(changes)
            with self.subTest(direction=changes), self.assertRaises(ProjectError):
                validate_project(draft)
        for changes in [{"props": ["phone", "phone"]}, {"props": ["lamp"]}, {"focus": "unknown"},
                        {"cast": ["dara"]}, {"staging": [{"id": "dara"}, {"id": "dara"}]}]:
            draft = deepcopy(project)
            draft["scenes"][0]["shots"][0]["design"].update(changes)
            with self.subTest(design=changes), self.assertRaises(ProjectError):
                validate_project(draft)
        project["cast"][0]["appearance"]["hair"] = "unknown"
        with self.assertRaisesRegex(ProjectError, "appearance"):
            validate_project(project)
        old = fixture_story("cartoon-conversation", 6)
        original = deepcopy(old)
        self.assertEqual(migrate(old), original)
        self.assertEqual(old, original)


class ShotPreviewTests(unittest.TestCase):
    def setUp(self):
        self.project = fixture_story("cafe-conversation", 6)
        self.project["overlays"] = [layer("before", 0, 24), layer("left", 1, 25),
                                    layer("through", 3, 66), layer("right", 47, 60), layer("after", 48, 64)]
        self.project["overlays"][3]["hidden"] = True

    def test_clip_uses_half_open_ranges_and_unchanged_source(self):
        original = deepcopy(self.project)
        result = respond({"op": "isolateShot", "project": self.project, "shot": "dialogue-2"})
        self.assertEqual(result["frames"], 24)
        self.assertEqual([(s["id"], s["start"], s["end"]) for s in result["shots"]], [("dialogue-2", 0, 24)])
        clip = result["project"]
        self.assertEqual([(s["id"], s["start"], s["end"]) for s in clip["overlays"]],
                         [("left", 0, 1), ("through", 0, 24), ("right", 23, 24)])
        self.assertTrue(clip["overlays"][-1]["hidden"])
        self.assertEqual(result["preview"], {"start": 24, "ranges": {"left": [1, 25], "through": [3, 66],
                                                                      "right": [47, 60]}})
        clip["scenes"][0]["shots"][0]["design"]["staging"].clear()
        self.assertEqual(self.project, original)
        with self.assertRaisesRegex(ProjectError, "existing shot"):
            isolate_shot(self.project, "missing")

    def test_later_scene_voice_music_and_missing_unrelated_asset(self):
        project = migrate(fixture_story("market", 6))
        project["profiles"] = [{"id": "narrator", "name": "Reader", "language": "km"}]
        for index, key in enumerate(("other", "selected", "track")):
            digest = str(index) * 64
            project["assets"].append({"id": key, "kind": "music" if key == "track" else "voice",
                                      "path": f"media/{digest}.wav", "creator": "QA", "license": "Test",
                                      "use": "project", "sha256": digest})
        first, last = project["scenes"][0]["shots"][0], project["scenes"][-1]["shots"][-1]
        first["voice"] = {"asset": "other", "profile": "narrator"}
        last["voice"] = {"asset": "selected", "profile": "narrator"}
        project["music"] = {"asset": "track", "volume": .25}
        clip, preview = shot_preview(project, last["id"])
        self.assertEqual(preview["start"], 144 - last["frames"])
        self.assertEqual([item["id"] for item in used_assets(clip)], ["selected", "track"])
        self.assertEqual(clip["scenes"][0]["id"], project["scenes"][-1]["id"])

    def test_invalid_or_changed_timing_cannot_resume(self):
        clip, preview = shot_preview(self.project, "dialogue-2")
        with tempfile.TemporaryDirectory() as folder:
            job = Path(folder)
            write_json(job / "project.json", clip)
            write_json(job / "preview.json", preview)
            self.assertFalse(run(job, job, "lotus-blender-missing", "draft"))
            self.assertTrue((job / "snapshot.json").is_file())
            preview["ranges"]["through"][0] = 1
            write_json(job / "preview.json", preview)
            self.assertFalse(run(job, job, "lotus-blender-missing", "draft"))
            self.assertIn("snapshot or worker changed", (job / "status.json").read_text())
            for value in (True, "24", -1, 999999):
                write_json(job / "preview.json", {**preview, "start": value})
                with self.subTest(value=value), self.assertRaises(ProjectError):
                    preview_timing(job, clip, 24)
