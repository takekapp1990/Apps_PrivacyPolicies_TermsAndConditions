"""Generate the sitemap from Git-managed, indexable pages and their canonical URLs."""

import argparse
from pathlib import Path
import re
import subprocess
from html.parser import HTMLParser
from urllib.parse import quote, unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

BASE_URL = "https://takekapp.com"
ROOT = Path(__file__).resolve().parents[1]
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
# PartyAmida is a private preview, including tracked legal pages carried for review.
EXCLUDED = {"PartyAmida"}
# These entry points send visitors to a localized LP, including the x-default LP.
LANGUAGE_REDIRECTS = {"AmidaMaker/index.html", "TimesTablesMemoryAwaAwaPon/index.html"}


class PageMetadata(HTMLParser):
    def __init__(self, source: str):
        super().__init__()
        self.canonical = None
        self.canonical_count = 0
        self.noindex = False
        self.redirect = False
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = {key: value or "" for key, value in attrs}
        if tag == "link" and "canonical" in attrs.get("rel", "").lower().split():
            self.canonical_count += 1
            self.canonical = attrs.get("href", "").strip()
        if tag == "meta":
            if attrs.get("name", "").lower() in {"robots", "googlebot"}:
                directives = re.split(r"[,\s]+", attrs.get("content", "").lower())
                self.noindex |= "noindex" in directives or "none" in directives
            self.redirect |= attrs.get("http-equiv", "").lower() == "refresh"


def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], cwd=ROOT, encoding="utf-8")


def canonical_url(path: str, source: str) -> str | None:
    page = PageMetadata(source)
    if page.noindex or page.redirect:
        return None

    return resolve_canonical(path, page.canonical)


def resolve_canonical(path: str, canonical: str | None) -> str | None:
    """Keep self-referencing URLs only, allowing directory URLs for index pages."""
    default_path = path.removesuffix("index.html") if Path(path).name == "index.html" else path
    default_url = f"{BASE_URL}/{quote(default_path, safe='/')}"
    if not canonical:
        return default_url

    url = urlsplit(urljoin(default_url, canonical))
    target = unquote(url.path).lstrip("/")
    if url.scheme != "https" or url.netloc != urlsplit(BASE_URL).netloc or url.query or url.fragment:
        return None
    if target == path or (target + "index.html" == path and (not target or target.endswith("/"))):
        return url.geturl()
    # Aliases point to a page that will be considered under its own path.
    return None


def public_part(name: str) -> bool:
    return not name.startswith((".", "_")) and name not in EXCLUDED


def is_site_page(path: str) -> bool:
    return (path.endswith(".html") and path not in LANGUAGE_REDIRECTS
            and all(public_part(part) for part in Path(path).parts))


def prior_dates(source: str) -> dict[str, str]:
    return {
        node.findtext(f"{{{NS}}}loc"): node.findtext(f"{{{NS}}}lastmod", default="")
        for node in ET.fromstring(source).findall(f"{{{NS}}}url")
    }


def committed_dates(revision: str, paths: set[str]) -> dict[str, str]:
    if not paths:
        return {}
    history = git("-c", "core.quotePath=false", "log", "--format=%x1e%cs", "--name-only",
                  revision, "--", *sorted(paths))
    result = {}
    for group in history.split("\x1e"):
        if not group.strip():
            continue
        date, *files = group.strip().splitlines()
        for file in files:
            if file in paths:
                result.setdefault(file, date)
    return result


def generate_sitemap(
    include_ref: str | None = None,
    check: bool = False,
    include_pages: tuple[str, ...] = (),
    skip_new_sections: frozenset[str] = frozenset(),
) -> None:
    tracked = set(git("ls-files", "-z").split("\0"))
    local_pages = tracked | set(include_pages)
    for path in include_pages:
        if Path(path).is_absolute() or not is_site_page(path) or not (ROOT / path).is_file():
            raise SystemExit(f"Not a local sitemap page: {path}")
    upstream_only = set()
    output = ROOT / "sitemap.xml"
    previous = prior_dates(output.read_text()) if output.exists() else {}
    preferred_order = list(previous)
    if include_ref:
        upstream_only = set(git("ls-tree", "-rz", "--name-only", include_ref).split("\0")) - local_pages
        upstream_dates = prior_dates(git("show", f"{include_ref}:sitemap.xml"))
        preferred_order = list(dict.fromkeys([*upstream_dates, *preferred_order]))
        for url, date in upstream_dates.items():
            previous[url] = max(date, previous.get(url, ""))

    pages = {}
    for path in sorted(local_pages | upstream_only):
        if not is_site_page(path):
            continue
        if path in upstream_only:
            # Keep the published copy when the checkout predates the public branch.
            source = git("show", f"{include_ref}:{path}")
        else:
            file = ROOT / path
            if not file.is_file():
                continue
            source = file.read_text(encoding="utf-8")
        url = canonical_url(path, source)
        if url and (url in previous or Path(path).parts[0] not in skip_new_sections):
            pages[url] = path

    ET.register_namespace("", NS)
    urlset = ET.Element(f"{{{NS}}}urlset")
    local_paths = set(pages.values()) - upstream_only
    baseline = include_ref or git("log", "-1", "--format=%H", "HEAD", "--", "sitemap.xml").strip()
    revision = f"{baseline}..HEAD" if baseline else "HEAD"
    dates = committed_dates(revision, local_paths)
    undated = {path for url, path in pages.items() if not previous.get(url) and path not in dates}
    dates.update(committed_dates("HEAD", undated & local_paths))
    if include_ref:
        dates.update(committed_dates(include_ref, undated & upstream_only))
    ordered_urls = [url for url in preferred_order if url in pages]
    ordered_urls.extend(sorted(pages.keys() - set(ordered_urls)))
    for url in ordered_urls:
        path = pages[url]
        entry = ET.SubElement(urlset, f"{{{NS}}}url")
        ET.SubElement(entry, f"{{{NS}}}loc").text = url
        lastmod = max(previous.get(url, ""), dates.get(path, ""))
        if lastmod:
            ET.SubElement(entry, f"{{{NS}}}lastmod").text = lastmod

    ET.indent(urlset, space="  ")
    content = ET.tostring(urlset, encoding="utf-8", xml_declaration=True).decode() + "\n"
    if check:
        if output.read_text() != content:
            raise SystemExit("sitemap.xml is out of date")
    else:
        output.write_text(content, encoding="utf-8")
    print(f"{'Checked' if check else 'Generated'} {len(pages)} canonical URLs.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--include-ref", help="Include published HTML from this ref when absent from the checkout")
    parser.add_argument("--include-page", action="append", default=[], metavar="PATH",
                        help="Include this local HTML page before it is tracked (repeatable)")
    parser.add_argument("--skip-new-section", action="append", default=[], metavar="DIRECTORY",
                        help="Keep existing entries but defer new URLs in this top-level directory (repeatable)")
    parser.add_argument("--check", action="store_true", help="Validate sitemap.xml without writing it")
    args = parser.parse_args()
    generate_sitemap(args.include_ref, args.check, tuple(args.include_page), frozenset(args.skip_new_section))
