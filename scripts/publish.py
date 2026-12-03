"""Send the tested archive and the activation command in one SSH session."""

import os
from pathlib import Path
import shlex
import subprocess
import sys
from tempfile import TemporaryDirectory


def publish(archive):
    for name in ("DEPLOY_HOST", "DEPLOY_USER", "DEPLOY_SSH_KEY", "DEPLOY_KNOWN_HOSTS"):
        if not os.environ.get(name):
            raise SystemExit(f"Missing production setting: {name}")

    command = shlex.join([
        "minesweeper-release",
        os.environ["QUALITY_RUN_NUMBER"], os.environ["QUALITY_RUN_ATTEMPT"], os.environ["QUALITY_SHA"],
    ])
    with TemporaryDirectory() as directory, archive.open("rb") as bundle:
        key = Path(directory, "identity")
        key.touch(mode=0o600)
        key.write_text(os.environ["DEPLOY_SSH_KEY"].strip() + "\n", encoding="utf-8")
        hosts = Path(directory, "known_hosts")
        hosts.write_text(os.environ["DEPLOY_KNOWN_HOSTS"].strip() + "\n", encoding="utf-8")
        # Older receivers print absolute paths. SSH diagnostics and CalledProcessError
        # can also include the destination, so only expose the exit status to Actions.
        result = subprocess.run([
            "ssh", "-T", "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes",
            "-o", "StrictHostKeyChecking=yes", "-o", f"UserKnownHostsFile={hosts}",
            "-o", "ConnectTimeout=15", "-i", str(key),
            "-p", os.environ.get("DEPLOY_PORT") or "22", "-l", os.environ["DEPLOY_USER"],
            "--", os.environ["DEPLOY_HOST"], command,
        ], stdin=bundle, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if result.returncode:
            stage = "SSH transport" if result.returncode == 255 else "Remote deployment"
            raise SystemExit(f"{stage} failed (exit {result.returncode})")
        print("Release transfer completed. Verifying the public site next.")


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
