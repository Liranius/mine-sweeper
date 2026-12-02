"""Run once as the site administrator from the prepared bootstrap directory."""

import os
from pathlib import Path
import pwd
import re
import shutil
import subprocess
import sys
import tempfile


USER = "game-publisher"
HOME = Path("/var/lib/game-publisher")
ROOT = Path("/srv/example-game")
RECEIVER = Path("/usr/local/libexec/example-game/publish-release.sh")
SNIPPET = Path("/etc/nginx/snippets/example-game.conf")


def find_site(anchor):
    active = subprocess.check_output(["nginx", "-T"], text=True, stderr=subprocess.PIPE)
    files = {Path(p).resolve() for p in re.findall(r"^# configuration file (.+):$", active, re.M)}
    include = re.compile(r"^(\s*include[ \t]+" + re.escape(anchor) + r";[ \t]*(?:#[^\n]*)?)$", re.M)
    matches = []
    for path in files:
        if not path.is_relative_to("/etc/nginx"):
            continue
        original = path.read_text()
        if include.search(original) and re.search(r"^\s*server_name\s+[^;#]*\bwww\.example\.com\b", original, re.M):
            if len(include.findall(original)) != 1:
                raise RuntimeError("Expected one example-site include in the HTTPS site")
            directive = f"include {SNIPPET};"
            if re.search(r"^\s*" + re.escape(directive) + r"\s*$", original, re.M):
                updated = original
            else:
                updated = include.sub(lambda match: match[0] + "\n    " + directive, original)
            matches.append((path, original, updated))
    if len(matches) != 1:
        raise RuntimeError("Could not uniquely identify the existing example-site HTTPS site")
    return matches[0]


def replace_config(path, text):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as temp:
        temp.write(text)
    try:
        shutil.copystat(path, temp.name)
        stat = path.stat()
        os.chown(temp.name, stat.st_uid, stat.st_gid)
        os.replace(temp.name, path)
    finally:
        Path(temp.name).unlink(missing_ok=True)


def bootstrap(bundle):
    public_key = (bundle / "deploy.pub").read_text().strip()
    if not re.fullmatch(r"ssh-ed25519 [A-Za-z0-9+/=]+(?: [\w.-]+)?", public_key):
        raise ValueError("Invalid deployment public key")
    anchor = (bundle / "nginx-anchor").read_text().strip()
    if not re.fullmatch(r"/etc/nginx/[\w./-]+", anchor):
        raise ValueError("Expected an absolute Nginx include")
    path, original, updated = find_site(anchor)
    snippet = (bundle / "minesweeper.nginx.conf").read_bytes()
    if SNIPPET.exists() and SNIPPET.read_bytes() != snippet:
        raise RuntimeError("Existing Minesweeper snippet differs; review it before replacing")

    try:
        account = pwd.getpwnam(USER)
    except KeyError:
        if HOME.exists() or ROOT.exists():
            raise RuntimeError("Existing deployment directory needs review before creating account")
        subprocess.run(["useradd", "--system", "--user-group", "--no-create-home", "--home-dir",
                        str(HOME), "--shell", "/bin/bash", USER], check=True)
        account = pwd.getpwnam(USER)
    if account.pw_dir != str(HOME) or account.pw_uid == 0:
        raise RuntimeError("Unexpected deployment account")

    ssh_dir = HOME / ".ssh"
    authorized = ssh_dir / "authorized_keys"
    entry = f'restrict,command="/bin/bash {RECEIVER} --ssh {ROOT}" {public_key}\n'
    if authorized.exists() and authorized.read_text() != entry:
        raise RuntimeError("Existing deployment key differs; review rotation separately")
    for directory in (HOME, ssh_dir, RECEIVER.parent, ROOT):
        directory.mkdir(mode=0o755, parents=True, exist_ok=True)
    # sshd reads the account's key after dropping privileges; only root may change it.
    authorized.write_text(entry)
    authorized.chmod(0o644)
    subprocess.run(["install", "-m", "0755", str(bundle / RECEIVER.name), str(RECEIVER)], check=True)
    os.chown(ROOT, account.pw_uid, account.pw_gid)
    ROOT.chmod(0o755)
    new_snippet = not SNIPPET.exists()
    if new_snippet:
        subprocess.run(["install", "-m", "0644", str(bundle / "minesweeper.nginx.conf"), str(SNIPPET)], check=True)
    try:
        if updated != original:
            replace_config(path, updated)
        subprocess.run(["nginx", "-t"], check=True)
        subprocess.run(["systemctl", "reload", "nginx"], check=True)
    except BaseException:
        if updated != original:
            replace_config(path, original)
        if new_snippet:
            SNIPPET.unlink()
        subprocess.run(["nginx", "-t"], check=True)
        subprocess.run(["systemctl", "reload", "nginx"], check=True)
        raise
    print("Minesweeper release account and HTTPS route are ready.")


if __name__ == "__main__":
    bootstrap(Path(sys.argv[1]))
