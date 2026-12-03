"""Compare the public Minesweeper site to the archive verified by Quality."""

import os
import sys
import tarfile
import time
from urllib.error import URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen


SITE = os.environ.get("PUBLIC_SITE_URL", "")


def check(url, canonical, expected):
    request = Request(url, headers={"Cache-Control": "no-cache", "Accept-Encoding": "identity"})
    with urlopen(request, timeout=15) as response:
        if response.geturl() != canonical or response.status != 200:
            raise ValueError(f"Unexpected response at {url}: {response.status} {response.geturl()}")
        if response.read(len(expected) + 1) != expected:
            raise ValueError(f"Published bytes differ at {url}")


def verify(archive):
    with tarfile.open(archive, "r:gz") as site:
        index = site.extractfile("./index.html").read()
        check(SITE.rstrip("/"), SITE, index)
        check(SITE, SITE, index)
        for entry in site.getmembers():
            if entry.isfile():
                url = SITE + quote(entry.name.removeprefix("./"))
                check(url, url, site.extractfile(entry).read())


if __name__ == "__main__":
    url = urlsplit(SITE)
    if not url.hostname or SITE != f"https://{url.hostname}/minesweeper/":
        raise SystemExit("Set PUBLIC_SITE_URL to the HTTPS origin followed by /minesweeper/")
    if sys.argv[1] == "--validate-url":
        sys.exit(0)
    for attempt in range(5):
        try:
            verify(sys.argv[1])
            print(f"Verified public entry, redirect and all release files at {SITE}")
            break
        except (OSError, ValueError, URLError) as error:
            if attempt == 4:
                raise
            print(f"{error}; retrying", flush=True)
            time.sleep(5)
