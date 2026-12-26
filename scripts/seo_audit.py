#!/usr/bin/env python3
"""Read-only SEO checks for the public TakeKApp static site.

This script intentionally inspects repository files only. It does not use
credentials, Search Console data, App Store analytics, or Play Console data.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlparse

if __package__:
    from . import generate_sitemap as sitemap
else:
    import generate_sitemap as sitemap


ROOT = Path(__file__).resolve().parents[1]
BASE_HOSTS = {"takekapp.com", "www.takekapp.com"}
LARGE_ASSET_BYTES = 2 * 1024 * 1024


class PageParser(sitemap.PageMetadata):
    def __init__(self, source: str) -> None:
        self.links: list[tuple[str, str]] = []
        self.descriptions: list[str] = []
        self.images = 0
        self.images_without_dimensions = 0
        self.viewer = False
        super().__init__(source)
        self.close()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        super().handle_starttag(tag, attrs)
        attributes = {name: value or "" for name, value in attrs}
        for attribute in ("href", "src", "poster"):
            if attribute in attributes:
                self.links.append((attribute, attributes[attribute]))
        if tag == "meta":
            content = attributes.get("content", "").strip()
            if attributes.get("name", "").lower() == "description":
                self.descriptions.append(content)
            if attributes.get("http-equiv", "").lower() == "refresh":
                match = re.search(r";\s*url\s*=\s*(.+)", content, re.I)
                if match:
                    self.links.append(("refresh", match[1].strip("\"'")))
        if tag == "dialog":
            self.viewer = attributes.get("id") in {"screen-view", "image-viewer"}
        if tag == "img":
            # The enlarged image is assigned only after a visitor opens the viewer.
            if self.viewer and "src" not in attributes and "srcset" not in attributes:
                return
            self.images += 1
            if not all(re.fullmatch(r"[1-9][0-9]*", attributes.get(key, ""))
                       for key in ("width", "height")):
                self.images_without_dimensions += 1

    def handle_endtag(self, tag: str) -> None:
        if tag == "dialog":
            self.viewer = False


def iter_html() -> list[Path]:
    # Prune relative to the site root, even when the checkout is inside _private_docs.
    pages = []
    for directory, dirs, files in os.walk(ROOT):
        dirs[:] = [name for name in dirs if sitemap.public_part(name)]
        pages.extend(Path(directory) / name for name in files
                     if name.endswith(".html") and sitemap.public_part(name))
    return sorted(pages)


def relative(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def first_match(pattern: str, source: str) -> str | None:
    match = re.search(pattern, source, flags=re.I | re.S)
    return html.unescape(match.group(1).strip()) if match else None


def local_target(page: Path, raw_url: str) -> Path | None:
    raw_url = html.unescape(raw_url.strip())
    if not raw_url or raw_url.startswith(("#", "mailto:", "tel:", "data:", "javascript:")):
        return None

    parsed = urlparse(raw_url)
    if parsed.scheme in {"http", "https"}:
        if parsed.hostname not in BASE_HOSTS:
            return None
        target = ROOT / unquote(parsed.path.lstrip("/"))
    elif parsed.scheme or raw_url.startswith("//"):
        return None
    elif parsed.path.startswith("/"):
        target = ROOT / unquote(parsed.path.lstrip("/"))
    else:
        target = page.parent / unquote(parsed.path)

    if not parsed.path or parsed.path.endswith("/"):
        target = target / "index.html"
    return target.resolve()


def sitemap_urls() -> set[str]:
    tree = ET.parse(ROOT / "sitemap.xml")
    namespace = {"s": sitemap.NS}
    return {
        element.text.strip()
        for element in tree.findall("s:url/s:loc", namespace)
        if element.text
    }


def audit(strict: bool) -> int:
    errors: list[str] = []
    warnings: list[str] = []
    expected_urls: set[str] = set()
    legacy_targets: dict[str, str] = {}
    referenced_assets: set[Path] = set()
    image_count = 0

    pages = iter_html()
    if not pages:
        errors.append("No public HTML pages found")
    for path in pages:
        rel = relative(path)
        source = path.read_text(encoding="utf-8", errors="ignore")
        parser = PageParser(source)
        if not first_match(r"<title[^>]*>(.*?)</title>", source):
            errors.append(f"{rel}: missing <title>")
        if parser.canonical_count > 1:
            errors.append(f"{rel}: multiple canonical URLs")
        if len(parser.descriptions) > 1:
            errors.append(f"{rel}: multiple meta descriptions")
        if not parser.noindex and not parser.redirect:
            if not any(parser.descriptions):
                errors.append(f"{rel}: missing meta description")
            if not parser.canonical:
                errors.append(f"{rel}: missing canonical URL")
            elif sitemap.is_site_page(rel):
                # Published legacy documents intentionally point to the current edition.
                legacy = re.fullmatch(r"AwaAwaPon/(ja|en)/(privacy_policy|terms_and_conditions)_legacy.html", rel)
                if legacy:
                    current = rel.replace("_legacy.html", f"_{legacy[1]}.html")
                    legacy_targets[rel] = f"{sitemap.BASE_URL}/{current}"
                    if parser.canonical != legacy_targets[rel]:
                        errors.append(f"{rel}: expected canonical {legacy_targets[rel]}")
                else:
                    url = sitemap.resolve_canonical(rel, parser.canonical)
                    if url:
                        expected_urls.add(url)
                    else:
                        errors.append(f"{rel}: unexpected canonical URL: {parser.canonical}")

        for match in re.finditer(
            r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
            source,
            flags=re.I | re.S,
        ):
            try:
                json.loads(html.unescape(match.group(1)))
            except json.JSONDecodeError as exc:
                errors.append(f"{rel}: invalid JSON-LD ({exc.msg}, line {exc.lineno})")

        if parser.images_without_dimensions:
            warnings.append(f"{rel}: {parser.images_without_dimensions} image(s) missing valid dimensions")
        image_count += parser.images
        for attribute, url in parser.links:
            target = local_target(path, url)
            if target is None:
                continue
            try:
                target.relative_to(ROOT.resolve())
            except ValueError:
                warnings.append(f"{rel}: {attribute} escapes repository: {url}")
                continue
            if not target.exists():
                warnings.append(f"{rel}: missing local target: {url}")
            elif attribute in {"src", "poster"} and target.is_file():
                referenced_assets.add(target)

    for rel, target in legacy_targets.items():
        if target not in expected_urls:
            errors.append(f"{rel}: canonical target is not indexable: {target}")

    listed_urls = sitemap_urls()
    if listed_urls != expected_urls:
        print("Refresh sitemap.xml after staging new pages: python3 scripts/generate_sitemap.py")
    for url in sorted(expected_urls - listed_urls):
        errors.append(f"sitemap missing canonical URL: {url}")
    for url in sorted(listed_urls - expected_urls):
        warnings.append(f"sitemap URL has no indexable canonical page: {url}")

    for asset in sorted(referenced_assets):
        size = asset.stat().st_size
        if size > LARGE_ASSET_BYTES:
            warnings.append(f"large referenced asset ({size / 1024 / 1024:.1f} MiB): {relative(asset)}")

    print(
        f"Audited {len(pages)} HTML files; "
        f"{len(expected_urls)} canonical URLs; {image_count} images."
    )
    if errors:
        print("\nErrors:")
        for message in errors:
            print(f"  - {message}")
    if warnings:
        counts = Counter(message.split(":", 1)[0] for message in warnings)
        print(f"\nWarnings ({len(warnings)} total across {len(counts)} files/categories):")
        for message in warnings[:100]:
            print(f"  - {message}")
        if len(warnings) > 100:
            print(f"  - ... {len(warnings) - 100} more warning(s)")

    if errors or (strict and warnings):
        return 1
    print("\nSEO audit passed.")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Treat warnings, such as missing local assets, as failures.",
    )
    args = parser.parse_args()
    sys.exit(audit(strict=args.strict))


if __name__ == "__main__":
    main()
