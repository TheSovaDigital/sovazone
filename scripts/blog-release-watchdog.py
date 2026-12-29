#!/usr/bin/env python3
"""Independent, bounded recovery of already reviewed calendar publication requests."""
import datetime as dt
import hashlib
import json
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

ROOT = Path(".")
SITE = "https://sovazone.com"
WORKFLOW = "blog-library-publish.yml"
PREFIXES = ("", "en/")


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def api(path, payload=None):
    req = Request(
        "https://api.github.com/repos/" + os.environ["GITHUB_REPOSITORY"] + path,
        data=None if payload is None else json.dumps(payload).encode(),
        headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"],
                 "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28",
                 "Content-Type": "application/json"},
    )
    with urlopen(req, timeout=20) as resp:
        data = resp.read()
        return json.loads(data) if data else None


def public_file(path):
    request = Request(SITE + "/" + path, headers={
        "User-Agent": "SovaZone-Release-Watchdog/1.1", "Cache-Control": "no-cache"})
    with urlopen(request, timeout=10) as response:
        if response.status != 200 or response.url != request.full_url:
            raise RuntimeError(f"Unexpected route for {path}")
        data = response.read(5_000_001)
        if len(data) > 5_000_000:
            raise RuntimeError(f"Unexpected size for {path}")
        return data


def check_distribution(prefix, slug, day):
    path = prefix + "post/" + slug
    expected = SITE + "/" + path
    archive = public_file(prefix + "blog").decode()
    assert f'href="/{path}"' in archive, "Archive missing " + path
    sitemap = ET.fromstring(public_file("en/sitemap.xml" if prefix else "sitemap-blog.xml"))
    assert expected in {loc.text for loc in sitemap.findall(".//{*}loc")}, "Sitemap missing " + path
    for name in ("blog-feed.xml", "feed.xml", "rss.xml"):
        channel = ET.fromstring(public_file(prefix + name))
        item = next((i for i in channel.findall("channel/item") if i.findtext("link") == expected), None)
        assert item is not None, f"{prefix}{name} missing {path}"
        assert parsedate_to_datetime(item.findtext("pubDate")).date().isoformat() == day, f"RSS date mismatch {path}"


def check_public(entry):
    slug = entry["slug"]
    release_day = None
    for prefix in PREFIXES:
        path = prefix + "post/" + slug
        expected = SITE + "/" + path
        for attempt in range(2):
            try:
                with urlopen(Request(expected, headers={"User-Agent": "SovaZone-Release-Watchdog/1.0", "Cache-Control": "no-cache"}), timeout=20) as resp:
                    html = resp.read(2_000_000).decode("utf-8", errors="replace")
                    assert resp.status == 200 and 'text/html' in resp.headers.get("Content-Type", "")
                    assert resp.url.rstrip("/") == expected
                    assert re.search(r'<link\b[^>]*rel=["\']canonical["\'][^>]*href=["\']' + re.escape(expected) + r'["\']', html, re.I), path
                    assert "/image/blog/" + slug + ".webp" in html, path
                    schema = re.search(r'<script[^>]+id="schema-article"[^>]*>(.*?)</script>', html, re.S)
                    assert schema, "Missing article data " + path
                    day = dt.date.fromisoformat(json.loads(schema[1])["datePublished"][:10]).isoformat()
                    assert release_day in (None, day), "RU/EN release date mismatch " + path
                    release_day = day
                break
            except (HTTPError, URLError, TimeoutError, AssertionError) as exc:
                if attempt == 1:
                    raise RuntimeError(f"Public page failed: {path}: {exc}") from exc
                time.sleep(5)
        index = json.loads(public_file(prefix + "content/blog/index.json"))
        matches = [p for p in index if p["slug"] == slug]
        assert len(matches) == 1, "Public index mismatch " + path
        assert matches[0]["date"][:10] == day, "Index date mismatch " + path
        assert matches[0]["cover"] == f"/image/blog/{slug}.webp", "Index cover mismatch " + path
        check_distribution(prefix, slug, day)
    with urlopen(SITE + "/image/blog/" + slug + ".webp", timeout=20) as resp:
        data = resp.read(10_000_001)
        assert resp.status == 200 and "image/webp" in resp.headers.get("Content-Type", "")
        assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
        assert hashlib.sha256(data).hexdigest() == entry["cover_sha256"], "Unexpected cover " + slug
    print("PUBLIC_VERIFIED", slug)


def recover(entry):
    slug = entry["slug"]
    assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug)
    branch = "editorial/blog-" + slug
    ref = quote(branch, safe="")
    try:
        branch_info = api("/branches/" + ref)
    except HTTPError as exc:
        if exc.code == 404:
            raise RuntimeError("Editorial preparation missing; no release branch for " + slug) from exc
        raise
    head = branch_info["commit"]["sha"]
    # The trusted workflow must match main. Do not execute altered workflow code.
    base = api("/contents/.github/workflows/" + WORKFLOW + "?ref=main")
    candidate = api("/contents/.github/workflows/" + WORKFLOW + "?ref=" + ref)
    assert base["sha"] == candidate["sha"], "Release branch workflow differs from main"
    try:
        request_file = api("/contents/.blog/library-publish-request.json?ref=" + ref)
    except HTTPError as exc:
        if exc.code == 404:
            raise RuntimeError("No pending request: inspect existing build and PR for " + slug) from exc
        raise
    import base64
    request = json.loads(base64.b64decode(request_file["content"]))
    assert request["slugs"] == [slug], "Unexpected request"
    # Never regenerate an outdated request or a draft that lacks editorial approval.
    today = dt.datetime.now(ZoneInfo("Asia/Yerevan")).date().isoformat()
    for prefix in PREFIXES:
        article = api("/contents/" + prefix + "content/blog/" + slug + ".md?ref=" + ref)
        raw = base64.b64decode(article["content"]).decode()
        assert re.search(r"^date:\s*" + today + r"\s*$", raw.split("---", 2)[1], re.M), "Release date needs editorial update"
    query = urlencode({"branch": branch, "head_sha": head, "per_page": 20})
    runs = api("/actions/workflows/" + WORKFLOW + "/runs?" + query)["workflow_runs"]
    if any(r["status"] != "completed" for r in runs):
        print("RELEASE_BUILD_ACTIVE", slug)
        return
    if not runs:
        api("/actions/workflows/" + WORKFLOW + "/dispatches", {"ref": branch})
        print("RECOVERY_DISPATCHED", slug)
        return
    last = max(runs, key=lambda r: r["id"])
    if last["conclusion"] in ("failure", "cancelled", "timed_out", "startup_failure") and last.get("run_attempt", 1) == 1:
        api("/actions/runs/" + str(last["id"]) + "/rerun-failed-jobs", {})
        print("RECOVERY_RETRIED", slug, last["id"])
        return
    raise RuntimeError(f"Release requires editor: {slug}, run {last['id']}, conclusion {last['conclusion']}")


def main():
    assert os.environ.get("GITHUB_REPOSITORY") == "TheSovaDigital/sovazone"
    today = dt.datetime.now(ZoneInfo("Asia/Yerevan")).date().isoformat()
    calendar = sorted(read(".blog/editorial-calendar.json")["entries"], key=lambda e: (e["date"], e["order"]))
    indexes = [{p["slug"]: p for p in read(prefix + "content/blog/index.json")} for prefix in PREFIXES]
    published, missing, partial = [], [], []
    for entry in calendar:
        if entry["date"] > today:
            break
        slug = entry["slug"]
        in_indexes = [slug in index for index in indexes]
        artifacts = [(ROOT / (prefix + "post/" + slug + ".html")).is_file() for prefix in PREFIXES]
        cover = (ROOT / ("image/blog/" + slug + ".webp")).is_file()
        flags = in_indexes + artifacts + [cover]
        if all(flags):
            published.append(entry)
        elif any(flags):
            partial.append(slug)
        else:
            missing.append(entry)
    for entry in missing:
        print("PENDING_RELEASE", entry["date"], entry["slug"], flush=True)
    if partial:
        raise RuntimeError("Partial release in main; repair, do not duplicate: " + ", ".join(partial))
    # Even a gap in the calendar must not hide a broken live release. Check the
    # actual publication date (a delayed release can have an older calendar date).
    if published:
        latest = max(published, key=lambda e: (
            indexes[0][e["slug"]].get("date", e["date"]), -e["order"]))
        check_public(latest)
    if missing:
        # Keep the existing checks, permissions and one-recovery-per-run limit.
        # A stale editorial request must not block a release due today.
        candidate = next((e for e in missing if e["date"] == today), missing[0])
        recover(candidate)
        return
    print("CALENDAR_OK", len(published))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("::error::" + str(exc).replace("\n", " "), file=sys.stderr)
        sys.exit(1)
