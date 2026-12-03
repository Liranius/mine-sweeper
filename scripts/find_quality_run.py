"""Resolve the trusted master build that Release may publish."""

import json
import os
from pathlib import Path
import subprocess
from time import monotonic, sleep


def matches(run, repo, sha):
    return (
        run["path"] == ".github/workflows/quality.yml"
        and (run["head_repository"] or {}).get("full_name") == repo
        and run["head_branch"] == "master"
        and run["head_sha"] == sha
        and run["event"] in ("push", "workflow_dispatch")
    )


def list_runs(repo, sha):
    command = [
        "gh", "api", "--method", "GET", f"repos/{repo}/actions/workflows/quality.yml/runs",
        "-f", "per_page=100",
    ]
    # GitHub's branch/SHA search index can lag behind the workflow's own run history.
    recent = json.loads(subprocess.check_output(command))["workflow_runs"]
    if any(matches(run, repo, sha) for run in recent):
        return recent
    older = subprocess.check_output([*command, "-f", "branch=master", "-f", f"head_sha={sha}"])
    return json.loads(older)["workflow_runs"]


def require_success(run):
    if run["status"] != "completed" or run["conclusion"] != "success":
        raise SystemExit(f"Quality run {run['id']} ended with {run['conclusion']}.")
    return run


def release_sequence(run_number, base):
    # GitHub restarts workflow counters when a repository is recreated. The
    # receiver orders releases across repositories, then by retry attempt.
    base = base or "0"
    if not base.isascii() or not base.isdecimal() or len(base) > 18:
        raise SystemExit("Invalid release sequence base")
    return int(base) + run_number


def wait_for_quality(repo, sha):
    started = monotonic()
    previous = None
    while True:
        runs = (run for run in list_runs(repo, sha) if matches(run, repo, sha))
        latest = max(runs, key=lambda run: (run["run_number"], run["run_attempt"]), default=None)
        if latest and latest["status"] == "completed":
            return require_success(latest)

        elapsed = monotonic() - started
        if not latest and elapsed >= 90:
            raise SystemExit(f"No master quality run found for {sha}. Run Frontend quality first.")
        if elapsed >= 25 * 60:
            raise SystemExit(f"Timed out waiting for master quality for {sha}.")
        status = "Waiting for quality run"
        if latest:
            status = f"Quality run {latest['id']} is {latest['status']}"
        if status != previous:
            print(f"{status} for {sha}", flush=True)
            previous = status
        sleep(15)


def main():
    repo, sha = os.environ["GITHUB_REPOSITORY"], os.environ["TARGET_SHA"]
    if os.environ["GITHUB_EVENT_NAME"] == "workflow_run":
        run = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())["workflow_run"]
        if not matches(run, repo, sha) or run["event"] != "push":
            raise SystemExit("Unexpected workflow_run source for automatic deployment.")
        require_success(run)
    else:
        run = wait_for_quality(repo, sha)
    sequence = release_sequence(run["run_number"], os.getenv("RELEASE_SEQUENCE_BASE"))
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        print(f"id={run['id']}", file=output)
        print(f"sha={run['head_sha']}", file=output)
        print(f"number={sequence}", file=output)
        print(f"attempt={run['run_attempt']}", file=output)


if __name__ == "__main__":
    main()
