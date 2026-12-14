import importlib.util
import tempfile
import unittest
from pathlib import Path
from datetime import date

spec = importlib.util.spec_from_file_location("stamp", Path(__file__).with_name("stamp-version.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class VersionStampTests(unittest.TestCase):
    def test_web_and_app(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            rev = "0123456789abcdef" * 2
            for lang in ("de", "en", "es", "fr", "pt"):
                (root / f"index-{lang}.html").write_text(f'<html lang="{lang}"><body><footer><p class="site-version">App version 1.0.12</p></footer></body></html>', encoding="utf-8")
            (root / "privacy.html").write_text('<html lang="en"><body>Privacy</body></html>', encoding="utf-8")
            module.stamp(root, "web", rev, build_date=date(2026, 12, 9))
            for page in root.glob("*.html"):
                text = page.read_text()
                self.assertIn(f'data-source-revision="{rev}"', text)
                self.assertNotIn(rev[:12], text.split('style="font-size:0.75rem;line-height:1.5;margin:0.5rem auto;text-align:center">')[-1])
                self.assertTrue(any(d in text for d in ("09.12.2026", "09/12/2026", "Dec 9, 2026")))
                self.assertNotIn("1.0.12", text)
            module.stamp(root, "android", rev, "874", build_date=date(2026, 12, 14))
            for page in root.glob("*.html"):
                text = page.read_text()
                self.assertIn('data-app-version="1.0.874"', text)
                self.assertIn('data-build-date="2026-12-14"', text)
                self.assertTrue(any(d in text for d in ("14.12.2026", "14/12/2026", "Dec 14, 2026")))
                self.assertNotIn("1.0.874", text.split('text-align:center">')[-1])
                self.assertNotIn(rev[:12], text.split('style="font-size:0.75rem;line-height:1.5;margin:0.5rem auto;text-align:center">')[-1])
                self.assertEqual(text.count('class="site-version"'), 1)
                self.assertIn(f'data-source-revision="{rev}"', text)

    def test_french_and_portuguese_labels(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            rev = "0123456789abcdef" * 2
            for lang in ("fr", "pt"):
                (root / f"index-{lang}.html").write_text(f'<html lang="{lang}"><body><footer><p class="site-version">x</p></footer></body></html>', encoding="utf-8")
            module.stamp(root, "web", rev, build_date=date(2026, 12, 9))
            self.assertIn("Mise à jour\u00a0: 09/12/2026", (root / "index-fr.html").read_text())
            self.assertIn("Atualização: 09/12/2026", (root / "index-pt.html").read_text())
            module.stamp(root, "android", rev, "874", build_date=date(2026, 12, 14))
            self.assertIn("Mise à jour\u00a0: 14/12/2026", (root / "index-fr.html").read_text())
            self.assertIn("Atualização: 14/12/2026", (root / "index-pt.html").read_text())

if __name__ == "__main__":
    unittest.main()
