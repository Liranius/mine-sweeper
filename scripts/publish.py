"""Send the tested archive and the activation command in one SSH session."""

import os
from pathlib import Path
import shlex
import subprocess
import sys
from tempfile import TemporaryDirectory


def confirmed(output, run, attempt, sha):
    receipt = f"Published {sha}".encode()
    # A retry on an older receiver names the already active release directory.
    active = f"Keeping active release releases/{run}-{attempt}-{sha}-".encode()
    return any(line == receipt or line.startswith((receipt + b" at ", active))
               for line in output.splitlines())


def publish(archive):
    for name in ("DEPLOY_HOST", "DEPLOY_USER", "DEPLOY_SSH_KEY", "DEPLOY_KNOWN_HOSTS"):
        if not os.environ.get(name):
            raise SystemExit(f"Missing production setting: {name}")

    run = os.environ["QUALITY_RUN_NUMBER"]
    attempt = os.environ["QUALITY_RUN_ATTEMPT"]
    sha = os.environ["QUALITY_SHA"]
    command = shlex.join(["minesweeper-release", run, attempt, sha])
    with TemporaryDirectory() as directory, archive.open("rb") as bundle:
        key = Path(directory, "identity")
        key.touch(mode=0o600)
        key.write_text(os.environ["DEPLOY_SSH_KEY"].strip() + "\n", encoding="utf-8")
        hosts = Path(directory, "known_hosts")
        hosts.write_text(os.environ["DEPLOY_KNOWN_HOSTS"].strip() + "\n", encoding="utf-8")
        # Older receivers print absolute paths and exit successfully for stale
        # requests. Check their acknowledgement without logging the response.
        result = subprocess.run([
            "ssh", "-T", "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes",
            "-o", "StrictHostKeyChecking=yes", "-o", f"UserKnownHostsFile={hosts}",
            "-o", "ConnectTimeout=15", "-i", str(key),
            "-p", os.environ.get("DEPLOY_PORT") or "22", "-l", os.environ["DEPLOY_USER"],
            "--", os.environ["DEPLOY_HOST"], command,
        ], stdin=bundle, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        if result.returncode:
            stage = "SSH transport" if result.returncode == 255 else "Remote deployment"
            raise SystemExit(f"{stage} failed (exit {result.returncode})")
        if not confirmed(result.stdout, run, attempt, sha):
            raise SystemExit("The server did not confirm activation of the requested revision")
        print("Release transfer completed. Verifying the public site next.")


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
