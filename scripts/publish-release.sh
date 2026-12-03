#!/usr/bin/env bash
# Executed on the static server. stdin contains the tested tar.gz.
set -euo pipefail
commit_pattern='^[0-9a-f]{40}([0-9a-f]{24})?$'
if [[ $# = 2 && $1 = --ssh ]]; then
  # The installed authorized_keys entry fixes the release root. Accept only release metadata.
  command_pattern='^minesweeper-release ([1-9][0-9]*) ([1-9][0-9]*) ([0-9a-f]{40}([0-9a-f]{24})?)$'
  if [[ ! ${SSH_ORIGINAL_COMMAND:-} =~ $command_pattern ]]; then
    echo "Expected a minesweeper-release command." >&2
    exit 2
  fi
  set -- "$2" "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}"
fi
root=$1
run=$2
attempt=$3
sha=$4
if [[ $root != /* || $root = / || ! $run =~ ^[1-9][0-9]*$ ||
      ! $attempt =~ ^[1-9][0-9]*$ || ! $sha =~ $commit_pattern ]]; then
  echo "Expected a dedicated absolute release directory, run number, attempt and commit SHA." >&2
  exit 1
fi
cd -- "$root"
umask 022
mkdir -p releases
exec 9>.publish.lock
flock -x 9

if [[ -L current ]]; then
  live=$(readlink current)
  if [[ ! $live =~ ^releases/([0-9]+)-([0-9]+)- ]]; then
    echo "Unrecognized current release." >&2
    exit 1
  fi
  if [[ $live == "releases/$run-$attempt-$sha-"* ]]; then
    echo "Published $sha"
    exit 0
  fi
  if (( BASH_REMATCH[1] > run || (BASH_REMATCH[1] == run && BASH_REMATCH[2] >= attempt) )); then
    echo "Keeping active release (requested run $run attempt $attempt)."
    exit 0
  fi
elif [[ -e current ]]; then
  echo "Expected current to be a release symlink." >&2
  exit 1
fi

work=$(mktemp -d .incoming.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/site"
tar --extract --gzip --no-same-owner --file=- --directory="$work/site"
for file in index.html ngsw.json ngsw-worker.js manifest.webmanifest; do
  if [[ ! -s "$work/site/$file" ]]; then
    echo "Incomplete PWA bundle: missing $file" >&2
    exit 1
  fi
done

release="releases/$run-$attempt-$sha-${work##*.}"
mv -T -- "$work/site" "$release"
ln -s -- "$release" "$work/current"
mv -Tf -- "$work/current" current
echo "Published $sha"
