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
printf 'restrict,command="%s" %s\n' "$receiver" "$(cat "$work/client.pub")" > "$work/authorized_keys"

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

python3 scripts/publish.py "$archive"
diff -qr clients/ng/dist/mine-sweeper "$DEPLOY_ROOT/current/"
