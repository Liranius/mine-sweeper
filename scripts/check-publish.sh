#!/usr/bin/env bash
set -euo pipefail
archive=$1
root=$(mktemp -d)
trap 'rm -rf -- "$root"' EXIT
sha=$(git rev-parse HEAD)
publish() {
  bash scripts/publish-release.sh "$root" "$1" "$2" "$sha"
}

output=$(publish 1 1 < "$archive")
[[ $output == "Published $sha" ]]
first=$(readlink "$root/current")
diff -qr clients/ng/dist/mine-sweeper "$root/current/"

# An interrupted upload must leave the live release intact.
if publish 2 1 < /dev/null; then
  echo "Publishing an empty archive unexpectedly succeeded." >&2
  exit 1
fi
[[ $(readlink "$root/current") = "$first" ]]
publish 2 2 < "$archive"
second=$(readlink "$root/current")
[[ $second != "$first" && -s "$root/$first/index.html" ]]
publish 1 2 < "$archive"
publish 2 2 < "$archive"
[[ $(readlink "$root/current") = "$second" ]]
