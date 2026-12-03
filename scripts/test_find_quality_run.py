import json
import unittest
from unittest.mock import patch

from find_quality_run import release_sequence, wait_for_quality
from publish import confirmed


REPO, SHA = "example/game", "a" * 64
SUCCESS = dict(
    id=23, path=".github/workflows/quality.yml", head_repository={"full_name": REPO},
    head_branch="master", head_sha=SHA, event="push", run_number=4, run_attempt=1,
    status="completed", conclusion="success",
)


class FindQualityRunTests(unittest.TestCase):
    def test_legacy_receiver_must_confirm_the_exact_revision(self):
        message = f"Keeping active release releases/16-2-{SHA}-example".encode()
        self.assertTrue(confirmed(message, "16", "2", SHA))
        self.assertFalse(confirmed(message, "1", "2", SHA))
        self.assertFalse(confirmed(message, "16", "1", SHA))
        self.assertFalse(confirmed(message, "16", "2", "b" * 64))
        self.assertTrue(confirmed(f"Published {SHA} at example".encode(), "16", "2", SHA))

    def test_release_order_survives_a_new_repository(self):
        self.assertEqual(release_sequence(1, None), 1)
        self.assertEqual(release_sequence(1, ""), 1)
        self.assertEqual(release_sequence(1, "42"), 43)
        self.assertEqual(release_sequence(2, "42"), 44)
        for invalid in ("-1", "abc", "0.5", "1" * 20):
            with self.subTest(base=invalid), self.assertRaises(SystemExit):
                release_sequence(1, invalid)

    def test_finds_current_build_before_github_indexes_its_branch(self):
        def api(args):
            runs = [] if "branch=master" in args else [SUCCESS]
            return json.dumps({"workflow_runs": runs})

        with patch("find_quality_run.subprocess.check_output", side_effect=api), \
             patch("find_quality_run.sleep", side_effect=AssertionError("Build already visible")):
            self.assertEqual(wait_for_quality(REPO, SHA), SUCCESS)

    def test_searches_for_an_older_commit_outside_the_recent_runs(self):
        pages = [dict(workflow_runs=[dict(SUCCESS, head_sha="b" * 64)]), dict(workflow_runs=[SUCCESS])]
        with patch("find_quality_run.subprocess.check_output", side_effect=map(json.dumps, pages)):
            self.assertEqual(wait_for_quality(REPO, SHA), SUCCESS)

    def test_waits_for_matching_build_to_appear_and_finish(self):
        unrelated = [
            dict(SUCCESS, **change) for change in (
                {"head_repository": {"full_name": "fork/game"}}, {"head_repository": None},
                {"event": "pull_request"}, {"head_branch": "feature"}, {"head_sha": "b" * 64},
                {"path": ".github/workflows/release.yml"},
            )
        ]
        pending = dict(SUCCESS, status="in_progress", conclusion=None)
        older = dict(SUCCESS, run_number=3)
        with patch("find_quality_run.list_runs", side_effect=[unrelated, [older, pending], [SUCCESS]]), \
             patch("find_quality_run.sleep") as sleep:
            self.assertEqual(wait_for_quality(REPO, SHA), SUCCESS)
            self.assertEqual(sleep.call_count, 2)

    def test_latest_failed_attempt_stops_release(self):
        failed = dict(SUCCESS, run_attempt=2, conclusion="failure")
        with patch("find_quality_run.list_runs", return_value=[SUCCESS, failed]), \
             self.assertRaisesRegex(SystemExit, "ended with failure"):
            wait_for_quality(REPO, SHA)

    def test_missing_and_stalled_runs_time_out(self):
        queued = dict(SUCCESS, status="queued", conclusion=None)
        for runs, message in (([], "No master quality run"), ([queued], "Timed out")):
            with self.subTest(message=message), \
                 patch("find_quality_run.list_runs", return_value=runs), \
                 patch("find_quality_run.monotonic", side_effect=[0, 1500]), \
                 self.assertRaisesRegex(SystemExit, message):
                wait_for_quality(REPO, SHA)
