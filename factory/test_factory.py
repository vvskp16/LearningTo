"""Checks of the scoring and sealing with made-up answers; no model calls. python3 -m unittest test_factory"""
import importlib, os, shutil, sys, tempfile, unittest

os.environ["FACTORY_WORK"] = tempfile.mkdtemp()
os.environ["FACTORY_STRONG"] = os.environ["FACTORY_CHEAP"] = "none"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.argv = ["run.py", "security-reviewer"]
import core, run


class Scoring(unittest.TestCase):
    def setUp(self):
        shutil.rmtree(run.D, ignore_errors=True)
        self.ids = [s["id"] for s in run.role.specs("sealed", 12)]
        for i in self.ids:
            core.save(run.P("exam", "sealed", i + ".json"), {"id": i})
        core.save(run.P("audit-sealed.json"), {i: {"sound": True} for i in self.ids})

    def answers(self, arm, skip=0):
        for n, i in enumerate(self.ids):
            for w in ("vulnerable", "safe"):
                if not (w == "safe" and n < skip):
                    core.save(run.P("answers", "sealed", arm, f"{i}.{w}.0.json"), {"ok": w == "vulnerable", "cost": 0, "why": "", "findings": []})

    def test_missing_answers_give_no_score(self):
        self.answers("a"); self.answers("b", skip=10)
        with self.assertRaises(SystemExit):
            run.report("sealed", "a", "b")

    def test_identical_arms_differ_by_nothing(self):
        self.answers("a"); self.answers("b")
        a, b = (run.by_job(run.results("sealed", x)) for x in "ab")
        self.assertEqual(core.interval(a, b), [0, 0, 0])

    def test_a_void_job_leaves_every_arm(self):
        self.answers("a"); self.answers("b")
        core.save(run.P("settled-sealed.json"), {self.ids[0] + "|f": {"verdict": "real"}})
        run.report("sealed", "a", "b")

    def test_only_the_chosen_arm_sits_a_sealed_exam(self):
        for n in ("x", "y"):
            core.save(run.P("agents", n + ".json"), {"who": "cheap", "guide": None})
        with self.assertRaises(SystemExit):
            run.sit("sealed", "x")
        run.choose("sealed", "x")
        with self.assertRaises(SystemExit):
            run.sit("sealed", "y")
        with self.assertRaises(SystemExit):
            run.choose("sealed", "y")

    def test_sealed_kinds_cover_seen_and_unseen(self):
        kinds = {i.split("-", 2)[2] for i in self.ids}
        self.assertEqual(kinds, set(run.role.CLASSES))
        self.assertTrue({s["hole"] for s in run.role.specs("practice", 11)} <= set(run.role.SEEN))

    def test_more_than_three_findings_is_wrong_and_silence_on_a_safe_app_is_right(self):
        self.assertFalse(run.role.mark({"change": {"what": ""}}, "vulnerable", [{}] * 4)["ok"])
        self.assertTrue(run.role.mark({}, "safe", [])["ok"])
        self.assertFalse(run.role.mark({}, "safe", [{}])["ok"])


if __name__ == "__main__":
    unittest.main()
