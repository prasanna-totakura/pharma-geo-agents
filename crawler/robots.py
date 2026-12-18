"""robots.txt (protego, Scrapy's parser): 4xx = everything allowed; 5xx / unreachable = nothing allowed
(conservative, as Google does)."""
from __future__ import annotations

from dataclasses import replace

from protego import Protego

from .explain import explain_error
from .fetch import FetchOptions, safe_fetch


def load_robots(origin: str, o: FetchOptions) -> dict:
    url = f"{origin}/robots.txt"
    try:
        r = safe_fetch(url, replace(o, scope_url=origin, accept="text/plain,*/*"))
    except Exception as e:  # noqa: BLE001 - every failure becomes a plain-language reason
        why = explain_error(e)
        return {"mode": "none", "txt": "", "sitemaps": [], "unreachable": why,
                "note": f"The site could not be reached: {why} Nothing was crawled."}
    if 400 <= r.status < 500:
        return {"mode": "all", "txt": "", "sitemaps": [], "note": f"robots.txt not found ({r.status}); all paths allowed."}
    if r.status >= 500:
        return {"mode": "none", "txt": "", "sitemaps": [], "note": f"robots.txt returned {r.status}; crawling stopped to be safe."}
    p = Protego.parse(r.body)
    return {"mode": "rules", "txt": r.body, "sitemaps": list(p.sitemaps), "note": "robots.txt respected."}


def allowed(txt: str, urls: list[str], user_agent: str) -> list[bool]:
    token = user_agent.split("/")[0]
    p = Protego.parse(txt)
    return [bool(p.can_fetch(u, token)) for u in urls]
