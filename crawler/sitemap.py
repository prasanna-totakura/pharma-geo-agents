"""Sitemap discovery: robots Sitemap: lines, else /sitemap.xml. Follows sitemap indexes; reads .gz sitemaps."""
from __future__ import annotations

import gzip
from dataclasses import replace
from urllib.parse import urlsplit

from lxml import etree

from .explain import explain_error
from .fetch import FetchOptions, safe_fetch
from .guard import same_site


def _locs(data: bytes) -> tuple[list[str], list[str]]:
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    parser = etree.XMLParser(resolve_entities=False, no_network=True, recover=True, huge_tree=False)
    root = etree.fromstring(data, parser)
    if root is None:
        return [], []
    sitemaps = [t.strip() for t in root.xpath("//*[local-name()='sitemap']/*[local-name()='loc']/text()")]
    urls = [t.strip() for t in root.xpath("//*[local-name()='url']/*[local-name()='loc']/text()")]
    return sitemaps, urls


def sitemap_urls(origin: str, from_robots: list[str], limit: int, o: FetchOptions) -> dict:
    out: list[str] = []
    seen: set[str] = set()
    notes: list[str] = []
    queue = [s for s in (from_robots or [f"{origin}/sitemap.xml"]) if _safe_same(s, origin)][:5]
    fetched = 0
    while queue and len(out) < limit * 4 and fetched < 8:
        sm = queue.pop(0)
        fetched += 1
        try:
            r = safe_fetch(sm, replace(o, scope_url=origin, accept="application/xml,text/xml,*/*", max_bytes=20_000_000))
            if r.status != 200:
                notes.append(f"Sitemap {urlsplit(sm).path} returned HTTP {r.status}{' (blocked)' if r.status == 403 else ''}.")
                continue
            idx, urls = _locs(r.raw)
            queue.extend(u for u in idx if _safe_same(u, origin))
            for u in urls:
                if u and _safe_same(u, origin) and u not in seen:
                    seen.add(u)
                    out.append(u)
        except Exception as e:  # noqa: BLE001
            notes.append(f"Sitemap {sm} could not be read ({explain_error(e)}).")
    return {"urls": out, "notes": notes}


def _safe_same(u: str, origin: str) -> bool:
    try:
        return same_site(u, origin)
    except ValueError:
        return False
