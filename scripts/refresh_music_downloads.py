"""Fetch all public release pages and refresh an explicitly dated snapshot."""
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / "assets/data/sintaxis-g-music-downloads.json"
API = "https://api.github.com/repos/SINTAXIS-G/sintaxis-g.github.io/releases"
PATTERNS = {
    "android": r"SintaxisGMusic-v\d+\.\d+\.\d+-(?:arm64|tv-armeabi-v7a|universal)\.apk",
    "windows": r"Sintaxis\.G\.Music_[\d.]+_x64(?:[-_][\w-]+)?\.(?:exe|msi|msix)",
    "macos": r"Sintaxis\.G\.Music_[\d.]+_aarch64\.dmg",
    "linux": r"Sintaxis\.G\.Music_[\d.]+_amd64\.(?:deb|AppImage|snap)",
}


def platform(name):
    return next((key for key, pattern in PATTERNS.items() if re.fullmatch(pattern, name, re.I)), None)


def summarize(assets):
    counts = dict.fromkeys(PATTERNS, 0)
    seen = set()
    for a in assets:
        k = platform(a["name"])
        if not k or type(a["id"]) is not int or a["id"] <= 0 or a["id"] in seen or type(a["download_count"]) is not int or a["download_count"] < 0:
            raise ValueError("Invalid installer entry")
        seen.add(a["id"])
        counts[k] += a["download_count"]
    return counts


def collect(releases):
    assets = {}
    for r in releases:
        if r["draft"] or not r["tag_name"].lower().startswith("sintaxis-g-music-v"):
            continue
        for a in r["assets"]:
            if not platform(a["name"]):
                continue
            record = {key: a[key] for key in ("id", "name", "download_count")}
            if record["id"] not in assets or assets[record["id"]]["download_count"] < record["download_count"]:
                assets[record["id"]] = record
    return sorted(assets.values(), key=lambda a:a["id"])


def refresh():
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "Sintaxis-G-public-download-statistics"}
    if os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    releases = []
    for page in range(1, 1001):
        with urlopen(Request(f"{API}?per_page=100&page={page}", headers=headers), timeout=30) as response:
            batch = json.load(response)
        if not isinstance(batch, list):
            raise ValueError("Invalid GitHub response")
        releases.extend(batch)
        if len(batch) < 100:
            break
    else:
        raise ValueError("Pagination limit reached")
    assets = collect(releases)
    if not assets:
        raise ValueError("No installer assets; refusing to overwrite snapshot")
    old = json.loads(PATH.read_text())
    counts = summarize(assets)
    payload = dict(old, asOf=datetime.now(timezone.utc).date().isoformat(), total=sum(counts.values()), platforms=counts, assets=assets)
    temp = PATH.with_suffix(".tmp")
    temp.write_text(json.dumps(payload, indent=2, ensure_ascii=False)+"\n")
    temp.replace(PATH)
    print(payload["total"], payload["asOf"], counts)


if __name__ == "__main__":
    refresh()
