"""Regression tests for the static site audit, using a small, isolated checkout."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

if __package__:
    from . import seo_audit
else:
    import seo_audit


class SeoTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve() / "_private_docs" / "site"
        self.root.mkdir(parents=True)
        root = patch.object(seo_audit, "ROOT", self.root)
        root.start()
        self.addCleanup(root.stop)
        self.page("index.html", "/")
        self.sitemap("/")

    def write(self, name, source):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(source, encoding="utf-8")

    def page(self, name, canonical, body=""):
        self.write(name, '<title>App</title><meta content="Overview" name="description">'
                   f'<link href="https://takekapp.com{canonical}" rel="canonical">{body}')

    def sitemap(self, *paths):
        entries = "".join(f"<url><loc>https://takekapp.com{p}</loc></url>" for p in paths)
        self.write("sitemap.xml", f'<urlset xmlns="{seo_audit.sitemap.NS}">{entries}</urlset>')

    def check(self, expected=0):
        output = StringIO()
        with redirect_stdout(output):
            result = seo_audit.audit(strict=True)
        self.assertEqual(expected, result, output.getvalue())
        return output.getvalue()

    def test_new_language_must_be_listed(self):
        self.page("NewApp/fr/index.html", "/NewApp/fr/")
        self.assertIn("sitemap missing canonical URL: https://takekapp.com/NewApp/fr/", self.check(1))
        self.sitemap("/", "/NewApp/fr/")
        self.check()
        self.write("NewApp/fr/index.html", '<title>Hidden</title><meta content="noindex" name="robots">')
        self.assertIn("sitemap URL has no indexable canonical page", self.check(1))

    def test_skip_only_private_files_and_real_redirects(self):
        for name in ("_private_docs/notes.html", "App/_templates/card.html", "PartyAmida/app.html"):
            self.write(name, '<img src="$incomplete">')
        self.write("old.html", '<title>Moved</title><meta content="0;url=/" http-equiv="refresh">')
        self.check()
        self.write("old.html", '<title>Moved</title><meta content="0;url=/gone/" http-equiv="refresh">')
        self.assertIn("missing local target: /gone/", self.check(1))
        self.write("old.html", "<title>App</title>")
        report = self.check(1)
        self.assertIn("missing canonical URL", report)
        self.assertIn("missing meta description", report)

    def test_legacy_exception_does_not_hide_wrong_canonicals(self):
        path = "AwaAwaPon/ja/privacy_policy_ja.html"
        self.page(path, "/" + path)
        self.page("AwaAwaPon/ja/privacy_policy_legacy.html", "/" + path)
        self.sitemap("/", "/" + path)
        self.check()
        self.page("other.html", "/" + path)
        self.assertIn("unexpected canonical URL", self.check(1))
        self.write(path, '<title>Private</title><meta name="googlebot" content="none">')
        self.assertIn("canonical target is not indexable", self.check(1))

    def test_duplicate_tags(self):
        self.page("index.html", "/", '<link rel="canonical" href="/">'
                  '<meta name="description" content="Duplicate">')
        report = self.check(1)
        self.assertIn("multiple canonical URLs", report)
        self.assertIn("multiple meta descriptions", report)

    def test_viewer_placeholder_and_static_images(self):
        self.page("index.html", "/", '<dialog id="screen-view"><img alt=""></dialog>')
        self.check()
        for width in ("", "0", "108.5", "auto"):
            with self.subTest(width=width):
                self.page("index.html", "/", f'<img src="data:," width="{width}" height="40">')
                self.assertIn("missing valid dimensions", self.check(1))
        self.page("index.html", "/", '<img src="data:," width="109" height="40">')
        self.check()
