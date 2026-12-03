#!/usr/bin/env bash
# Exercise the production SSH client against a disposable loopback server.
set -euo pipefail
archive=$1
work=$(mktemp -d "$HOME/.minesweeper-ssh.XXXXXXXX")
cleanup() {
  if [[ -n ${sshd_pid:-} ]]; then
    kill "$sshd_pid" 2>/dev/null || true
    wait "$sshd_pid" 2>/dev/null || true
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT

ssh-keygen -q -t ed25519 -N '' -f "$work/host"
ssh-keygen -q -t ed25519 -N '' -f "$work/client"
export DEPLOY_HOST=127.0.0.1 DEPLOY_PORT=22222 DEPLOY_ROOT="$work/releases-root"
DEPLOY_USER=$(id -un)
DEPLOY_SSH_KEY=$(cat "$work/client")
DEPLOY_KNOWN_HOSTS="[$DEPLOY_HOST]:$DEPLOY_PORT $(cat "$work/host.pub")"
export DEPLOY_USER DEPLOY_SSH_KEY DEPLOY_KNOWN_HOSTS
mkdir "$DEPLOY_ROOT"
printf -v receiver 'bash %q --ssh %q' "$PWD/scripts/publish-release.sh" "$DEPLOY_ROOT"
# Simulate an older receiver that still prints server details on both streams.
printf 'echo private-test-marker; echo private-test-marker >&2\n' > "$work/legacy.sh"
printf 'exec %s\n' "$receiver" >> "$work/legacy.sh"
printf 'restrict,command="bash %s/legacy.sh" %s\n' "$work" "$(cat "$work/client.pub")" > "$work/authorized_keys"

/usr/sbin/sshd -D -e -f /dev/null -h "$work/host" -p "$DEPLOY_PORT" \
  -o "ListenAddress=$DEPLOY_HOST" -o "AuthorizedKeysFile=$work/authorized_keys" \
  -o "AllowUsers=$DEPLOY_USER" -o AuthenticationMethods=publickey \
  -o "PidFile=$work/sshd.pid" >"$work/sshd.log" 2>&1 &
sshd_pid=$!
for _ in {1..50}; do
  if [[ -s "$work/sshd.pid" ]]; then break; fi
  if ! kill -0 "$sshd_pid" 2>/dev/null; then cat "$work/sshd.log" >&2; exit 1; fi
  sleep 0.1
done

output=$(python3 scripts/publish.py "$archive" 2>&1) || { echo "Loopback publish failed" >&2; exit 1; }
[[ $output == "Release transfer completed. Verifying the public site next." ]]
diff -qr clients/ng/dist/mine-sweeper "$DEPLOY_ROOT/current/"
active=$(readlink "$DEPLOY_ROOT/current")
python3 scripts/publish.py "$archive"
[[ $(readlink "$DEPLOY_ROOT/current") == "$active" ]]
if output=$(QUALITY_SHA=$(printf '%040d' 0) python3 scripts/publish.py "$archive" 2>&1); then
  echo "Stale deployment was reported as active" >&2
  exit 1
fi
[[ $output == "The server did not confirm activation of the requested revision" ]]
if output=$(QUALITY_RUN_NUMBER=$((QUALITY_RUN_NUMBER + 1)) python3 scripts/publish.py /dev/null 2>&1); then
  echo "Empty deployment unexpectedly succeeded" >&2
  exit 1
fi
[[ $output == "Remote deployment failed (exit 2)" ]]
