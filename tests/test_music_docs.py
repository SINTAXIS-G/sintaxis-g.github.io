import json
import re
import shutil
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from sync_music_docs import ROOT, MANIFEST, synchronize
from refresh_music_downloads import collect, summarize


class MusicDocs(unittest.TestCase):
    def test_current_sync(self):
        self.assertEqual([], synchronize(ROOT, check=True))

    def test_version_bump_no_history_rewrite(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            for folder in ("assets", "projects", "js"):
                shutil.copytree(ROOT / folder, root / folder)
            for name in ("index.html", "llms.txt", "sitemap.xml"):
                shutil.copy(ROOT / name, root / name)
            path = root / MANIFEST
            m = json.loads(path.read_text())
            old = m["android"]["version"]
            m["android"]["version"] = "99.1.2"
            m["android"]["versionCode"] += 1
            m["android"]["assets"]["arm64"] = 70 * 2**20
            path.write_text(json.dumps(m))
            histories = {}
            for suffix in ("", "-en"):
                p = root / f"projects/sintaxis-g-music{suffix}.html"
                histories[p] = p.read_text().split('id="changelog">',1)[1].split("<summary>",1)[1]
            self.assertTrue(synchronize(root, check=True))
            synchronize(root)
            self.assertEqual([], synchronize(root, check=True))
            for p, before in histories.items():
                s = p.read_text()
                self.assertIn("99.1.2-arm64.apk", s)
                self.assertIn("70.0 MB · v99.1.2", s)
                self.assertIn("sintaxis-g-music-v99.1.2/SHA256SUMS.txt", s)
                self.assertIn("sintaxis-g-music-v8.2.3/SHA256SUMS.txt", s)
                self.assertIn("sintaxis-g-music-v99.1.2", s.split('"sameAs": [',1)[1].split("]",1)[0])
                self.assertEqual(before, s.split('id="changelog">',1)[1].split("<summary>",1)[1])
                self.assertNotIn(f"latest/download/SintaxisGMusic-v{old}", s)

    def test_structured_data_and_sitemap(self):
        for p in [ROOT / "index.html", *(ROOT / "projects").glob("sintaxis-g-music*.html")]:
            for block in re.findall(r'<script type="application/ld\+json">\s*(.*?)\s*</script>', p.read_text(), re.S):
                json.loads(block)
        tree = ET.parse(ROOT / "sitemap.xml")
        urls = [el.text for el in tree.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        self.assertEqual(len(urls), len(set(urls)))
        for suffix in ("", "-en"):
            self.assertIn("https://sintaxisg.com/projects/sintaxis-g-music-technical"+suffix+".html", urls)

    def test_downloads_deduplicate_exclude_noninstallers_and_drafts(self):
        assets = [{"id":1,"name":"SintaxisGMusic-v8.10.2-arm64.apk","download_count":4},
                  {"id":1,"name":"SintaxisGMusic-v8.10.2-arm64.apk","download_count":7},
                  {"id":2,"name":"SHA256SUMS.txt","download_count":100},
                  {"id":3,"name":"Sintaxis.G.Music_0.7.0_x64-setup.exe","download_count":2}]
        result = collect([{"draft":False,"tag_name":"sintaxis-g-music-v8.10.2","assets":assets},
                          {"draft":True,"tag_name":"sintaxis-g-music-v9.0.0","assets":[{"id":4,"name":"SintaxisGMusic-v9.0.0-arm64.apk","download_count":99}]}])
        self.assertEqual({"android":7,"windows":2,"linux":0,"macos":0}, summarize(result))

    def test_snapshot_consistent(self):
        snapshot=json.loads((ROOT/"assets/data/sintaxis-g-music-downloads.json").read_text())
        self.assertEqual(snapshot["platforms"], summarize(snapshot["assets"]))
        self.assertEqual(snapshot["total"], sum(snapshot["platforms"].values()))


if __name__ == "__main__":
    unittest.main()
