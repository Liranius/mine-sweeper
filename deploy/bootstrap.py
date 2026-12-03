"""Run once as the site administrator from the prepared bootstrap directory."""

import json
import os
from pathlib import Path
import pwd
import re
import shutil
import subprocess
import sys
import tempfile


def site_path(value, parent, suffix=""):
    path = Path(value)
    if (not re.fullmatch(r"(/[a-zA-Z0-9_][a-zA-Z0-9_.-]*){2,}", value)
            or path == Path(parent) or not path.is_relative_to(parent)
            or not value.endswith(suffix) or path.resolve() != path):
        raise ValueError("Invalid site configuration path")
    return path


def find_site(anchor, host, snippet):
    active = subprocess.check_output(["nginx", "-T"], text=True, stderr=subprocess.PIPE)
    files = {Path(p).resolve() for p in re.findall(r"^# configuration file (.+):$", active, re.M)}
    include = re.compile(r"^(\s*include[ \t]+" + re.escape(str(anchor)) + r";[ \t]*(?:#[^\n]*)?)$", re.M)
    server = re.compile(r"^\s*server_name\s+(?:[^;#\s]+\s+)*" + re.escape(host) + r"(?=[;\s])", re.M)
    matches = []
    for path in files:
        if not path.is_relative_to("/etc/nginx"):
            continue
        original = path.read_text()
        if include.search(original) and server.search(original):
            if len(include.findall(original)) != 1:
                raise RuntimeError("Expected one anchor include in the HTTPS site")
            directive = f"include {snippet};"
            if re.search(r"^\s*" + re.escape(directive) + r"\s*$", original, re.M):
                updated = original
            else:
                updated = include.sub(lambda match: match[0] + "\n    " + directive, original)
            matches.append((path, original, updated))
    if len(matches) != 1:
        raise RuntimeError("Could not uniquely identify the existing HTTPS site")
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
    config = json.loads((bundle / "site.json").read_text(encoding="utf-8-sig"))
    host = config["siteHost"]
    user = config["deployUser"]
    if not re.fullmatch(r"[a-z_][a-z0-9_-]{0,31}", user) or user == "root":
        raise ValueError("Invalid deployment account")
    if not re.fullmatch(r"[a-zA-Z0-9.-]+", host) or host.endswith(".example.com"):
        raise ValueError("Set the site's actual DNS name")
    home = Path("/var/lib") / user
    root = site_path(config["releaseRoot"], "/srv")
    receiver = site_path(config["receiver"], "/usr/local/libexec", "/publish-release.sh")
    snippet_path = site_path(config["nginxSnippet"], "/etc/nginx", ".conf")
    anchor = site_path(config["nginxAnchor"], "/etc/nginx")
    if anchor == snippet_path:
        raise ValueError("The anchor must differ from the new snippet")
    public_key = (bundle / "deploy.pub").read_text().strip()
    if not re.fullmatch(r"ssh-ed25519 [A-Za-z0-9+/=]+(?: [\w.-]+)?", public_key):
        raise ValueError("Invalid deployment public key")
    path, original, updated = find_site(anchor, host, snippet_path)
    template = (bundle / "minesweeper.nginx.conf.template").read_text()
    snippet = template.replace("@SITE_HOST@", host).replace("@RELEASE_ROOT@", str(root))
    if snippet_path.exists() and snippet_path.read_text() != snippet:
        raise RuntimeError("Existing Minesweeper snippet differs; review it before replacing")

    try:
        account = pwd.getpwnam(user)
    except KeyError:
        if home.exists() or root.exists():
            raise RuntimeError("Existing deployment directory needs review before creating account")
        subprocess.run(["useradd", "--system", "--user-group", "--no-create-home", "--home-dir",
                        str(home), "--shell", "/bin/bash", user], check=True)
        account = pwd.getpwnam(user)
    if account.pw_dir != str(home) or account.pw_uid == 0:
        raise RuntimeError("Unexpected deployment account")

    ssh_dir = home / ".ssh"
    authorized = ssh_dir / "authorized_keys"
    entry = f'restrict,command="/bin/bash {receiver} --ssh {root}" {public_key}\n'
    if authorized.exists() and authorized.read_text() != entry:
        raise RuntimeError("Existing deployment key differs; review rotation separately")
    for directory in (home, ssh_dir, receiver.parent, root):
        directory.mkdir(mode=0o755, parents=True, exist_ok=True)
    # sshd reads the account's key after dropping privileges; only root may change it.
    authorized.write_text(entry)
    authorized.chmod(0o644)
    subprocess.run(["install", "-m", "0755", str(bundle / receiver.name), str(receiver)], check=True)
    os.chown(root, account.pw_uid, account.pw_gid)
    root.chmod(0o755)
    new_snippet = not snippet_path.exists()
    if new_snippet:
        snippet_path.write_text(snippet)
    try:
        if updated != original:
            replace_config(path, updated)
        subprocess.run(["nginx", "-t"], check=True)
        subprocess.run(["systemctl", "reload", "nginx"], check=True)
    except BaseException:
        if updated != original:
            replace_config(path, original)
        if new_snippet:
            snippet_path.unlink()
        subprocess.run(["nginx", "-t"], check=True)
        subprocess.run(["systemctl", "reload", "nginx"], check=True)
        raise
    print("Minesweeper release account and HTTPS route are ready.")


if __name__ == "__main__":
    bootstrap(Path(sys.argv[1]))
