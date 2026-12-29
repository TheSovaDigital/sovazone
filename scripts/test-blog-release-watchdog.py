import datetime as dt
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import base64

spec = importlib.util.spec_from_file_location("watchdog", Path(__file__).with_name("blog-release-watchdog.py"))
w = importlib.util.module_from_spec(spec)
spec.loader.exec_module(w)
SLUG = "test-release"


class CalendarTest(unittest.TestCase):
    def test_published_and_partial_and_missing(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(w, "ROOT", Path(tmp)), patch.dict(os.environ, {"GITHUB_REPOSITORY": "TheSovaDigital/sovazone"}):
            root = Path(tmp)
            def put(path, value):
                p = root / path
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(value)
            put(".blog/editorial-calendar.json", json.dumps({"entries": [{"slug": SLUG, "date": "2020-01-01", "order": 1}, {"slug": "future", "date": "2099-01-01", "order": 2}]}))
            for prefix in w.PREFIXES:
                put(prefix+"content/blog/index.json", "[]")
            with patch.object(w, "recover") as recover, patch.object(w, "check_public") as public:
                w.main()
                recover.assert_called_once()
                public.assert_not_called()
            put("content/blog/index.json", json.dumps([{"slug": SLUG}]))
            with patch.object(w, "recover") as recover:
                with self.assertRaisesRegex(RuntimeError, "Partial release"):
                    w.main()
                recover.assert_not_called()
            put("en/content/blog/index.json", json.dumps([{"slug": SLUG}]))
            for prefix in w.PREFIXES:
                put(prefix+"post/"+SLUG+".html", "<html></html>")
            put("image/blog/"+SLUG+".webp", "fixture")
            with patch.object(w, "check_public") as public, patch.object(w, "recover") as recover:
                w.main()
                public.assert_called_once()
                recover.assert_not_called()



    def test_backlog_does_not_hide_last_release_or_block_today(self):
        today = dt.datetime.now(w.ZoneInfo("Asia/Yerevan")).date().isoformat()
        recent = {"slug": "published", "date": "2020-01-01", "order": 1}
        missed = {"slug": "overdue", "date": "2020-01-02", "order": 2}
        due = {"slug": "today", "date": today, "order": 3}
        with tempfile.TemporaryDirectory() as tmp, patch.object(w, "ROOT", Path(tmp)), patch.dict(os.environ, {"GITHUB_REPOSITORY": "TheSovaDigital/sovazone"}):
            for name in ("post/published.html", "en/post/published.html", "image/blog/published.webp"):
                f = Path(tmp) / name
                f.parent.mkdir(parents=True,exist_ok=True)
                f.touch()
            def load(name):
                return {"entries": [recent, missed, due]} if name.endswith("calendar.json") else [recent]
            with patch.object(w, "read", side_effect=load), patch.object(w, "check_public") as check, patch.object(w, "recover") as recover:
                w.main()
                check.assert_called_once_with(recent)
                recover.assert_called_once_with(due)

    def test_distribution_requires_archive_map_and_dated_feeds(self):
        for prefix in w.PREFIXES:
            path = "/" + prefix + "post/example"
            url = w.SITE + path
            sitemap = "en/sitemap.xml" if prefix else "sitemap-blog.xml"
            files = {prefix+"blog": f'<a href="{path}">A</a>'.encode(),
                     sitemap: f'<urlset><url><loc>{url}</loc></url></urlset>'.encode()}
            for name in ("feed.xml", "blog-feed.xml", "rss.xml"):
                files[prefix+name] = (f'<rss><channel><item><link>{url}</link><pubDate>'
                    'Wed, 23 Dec 2026 00:00:00 GMT</pubDate></item></channel></rss>').encode()
            with patch.object(w, "public_file", side_effect=files.__getitem__):
                w.check_distribution(prefix, "example", "2026-12-23")
                with self.assertRaisesRegex(AssertionError,"RSS date"):
                    w.check_distribution(prefix, "example", "2026-12-24")
                files[prefix + "blog"] = b'<html></html>'
                with self.assertRaisesRegex(AssertionError,"Archive missing"):
                    w.check_distribution(prefix, "example", "2026-12-23")

class RecoveryTest(unittest.TestCase):
    def run_recovery(self, runs, mismatch=False):
        today = dt.datetime.now(w.ZoneInfo("Asia/Yerevan")).date().isoformat()
        encoded = lambda s: base64.b64encode(s.encode()).decode()
        def reply(path, payload=None):
            if path.startswith("/branches/"):
                return {"commit": {"sha": "abc"}}
            if "/contents/.github/workflows/" in path:
                return {"sha": "different" if mismatch and "?ref=main" not in path else "trusted"}
            if "/contents/.blog/library-publish-request.json" in path:
                return {"content": encoded(json.dumps({"slugs": [SLUG]}))}
            if "/content/blog/" in path:
                return {"content": encoded("---\ndate: "+today+"\n---\nbody")}
            if "/runs?" in path:
                return {"workflow_runs": runs}
            if payload is not None:
                return None
            raise AssertionError(path)
        with patch.object(w, "api", side_effect=reply) as api:
            if mismatch:
                with self.assertRaisesRegex(AssertionError, "differs"):
                    w.recover({"slug": SLUG})
            elif runs and runs[0].get("run_attempt") == 2:
                with self.assertRaisesRegex(RuntimeError, "requires editor"):
                    w.recover({"slug": SLUG})
            else:
                w.recover({"slug": SLUG})
            return [c for c in api.call_args_list if len(c.args) == 2 and c.args[1] is not None]

    def test_dispatch_missing_run(self):
        calls = self.run_recovery([])
        self.assertEqual(len(calls), 1)
        self.assertTrue(calls[0].args[0].endswith("/dispatches"))

    def test_running_no_duplicate(self):
        self.assertEqual(self.run_recovery([{"status": "in_progress", "id": 1}]), [])

    def test_retry_once(self):
        calls = self.run_recovery([{"status": "completed", "conclusion": "failure", "id": 1, "run_attempt": 1}])
        self.assertEqual(len(calls), 1)
        self.assertTrue(calls[0].args[0].endswith("/rerun-failed-jobs"))
        self.assertEqual(self.run_recovery([{"status": "completed", "conclusion": "failure", "id": 1, "run_attempt": 2}]), [])

    def test_refuse_changed_workflow(self):
        self.assertEqual(self.run_recovery([], mismatch=True), [])


if __name__ == "__main__":
    unittest.main()
