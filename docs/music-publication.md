# Sintaxis G Music: public documentation workflow

The manifest in `assets/data/sintaxis-g-music-manifest.json` records **published** Android and desktop releases, not app development branches. Update Android only after publishing its signed APKs and SHA256SUMS.txt. Verify the release tag, asset byte sizes and date; do not advance desktop versions automatically.

1. Edit the manifest and, if necessary, the platform-specific technical reference and evidence links.
2. Update the public historical changelog separately (do not relabel older benchmarks). Review desktop URLs manually if a desktop release changes.
3. Run `python3 scripts/sync_music_docs.py` and `python3 scripts/sync_music_docs.py --check`.
4. Run `python3 -m unittest discover -s tests -p test_music_docs.py`.
5. Review the diff and open a PR. No automatic merge or deployment.

## Public download stats

Run `python3 scripts/refresh_music_downloads.py` then the sync command. The refresh script reads **all pages** of GitHub's public Releases API, includes recognized installer filenames only and deduplicates by asset ID. The dated JSON is reachable without loading JavaScript. The existing live counter still queries GitHub with a one-hour cache; a crawler may see the snapshot rather than the live number. No user identifiers are collected. GitHub counts downloads, not unique users; store installs are excluded. Deleted assets are not counted by the public snapshot. Refresh manually before publication or when the snapshot needs updating. No scheduled production writes are enabled.

## What this does not certify

Public release notes are developer documentation, not independent DAC hardware certification. A decoder or DSD label alone cannot establish the physical output path, and the forensic lab cannot prove a file's original provenance. Search engines and AI assistants recrawl at their own pace; the site cannot force a model to refresh its information.
