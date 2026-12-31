"""JSON-lines worker. Next.js (lib/crawl/python.ts) writes one request per line on stdin:
{"id": 1, "cmd": "page", "args": {...}} and reads {"id": 1, "ok": true, "result": ...} from stdout.
Requests run on a small thread pool; the worker exits when stdin closes. Nothing else is printed on stdout."""
from __future__ import annotations

import json
import logging
import re
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

from .explain import bot_wall, explain_error, explain_status
from .extract import extract
from .fetch import FetchOptions, safe_fetch
from .guard import BlockedUrlError
from .robots import allowed, load_robots
from .sitemap import sitemap_urls

logging.basicConfig(stream=sys.stderr, level=logging.WARNING)
_out = threading.Lock()


def _opts(a: dict) -> FetchOptions:
    o = a.get("opts") or {}
    return FetchOptions(
        user_agent=a["ua"], timeout_ms=int(o.get("timeoutMs") or 10_000), max_bytes=int(o.get("maxBytes") or 3_000_000),
        scope_url=a.get("scope"), accept=a.get("accept") or "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        allow_private_for_tests=bool(o.get("allowPrivateForTests")),
    )


def cmd_fetch(a):
    try:
        return {"ok": True, "result": safe_fetch(a["url"], _opts(a)).to_json()}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "blocked": isinstance(e, BlockedUrlError), "reason": explain_error(e)}


def cmd_page(a):
    """Fetch one page and extract it. Classification and evidence stay in TypeScript."""
    url = a["url"]
    try:
        r = safe_fetch(url, _opts(a))
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "reason": explain_error(e), "skipped": isinstance(e, BlockedUrlError)}
    if r.login_gated:
        return {"ok": False, "reason": "Login-gated page excluded (no credentials are sent).", "skipped": True}
    if r.status >= 400:
        return {"ok": False, "reason": explain_status(r.status, r.body), "skipped": False}
    wall = bot_wall(r.body)
    if wall and len(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", r.body))) < 3000:
        return {"ok": False, "skipped": False,
                "reason": f"The site answered with {wall} (a challenge page instead of the content), which blocks automated crawlers."}
    if not re.search(r"html", r.content_type, re.I):
        return {"ok": False, "reason": f"Not an HTML page ({r.content_type or 'unknown type'}).", "skipped": True}
    x = extract(r.body, r.final_url)
    if x["hasPasswordField"] and len(x["text"]) < 4000:
        return {"ok": False, "reason": "Login-gated page excluded (password form).", "skipped": True}
    return {"ok": True, "status": r.status, "finalUrl": r.final_url, "redirects": r.redirects, "extracted": x}


COMMANDS = {
    "ping": lambda a: {"ok": True, "result": "pong"},
    "fetch": cmd_fetch,
    "page": cmd_page,
    "extract": lambda a: {"ok": True, "result": extract(a["html"], a["url"])},
    "robots": lambda a: {"ok": True, "result": load_robots(a["origin"], _opts(a))},
    "allowed": lambda a: {"ok": True, "result": allowed(a["txt"], a["urls"], a["ua"])},
    "sitemap": lambda a: {"ok": True, "result": sitemap_urls(a["origin"], a.get("fromRobots") or [], int(a.get("limit") or 25), _opts(a))},
}


def _handle(line: str):
    rid = None
    try:
        req = json.loads(line)
        rid = req.get("id")
        res = COMMANDS[req["cmd"]](req.get("args") or {})
    except Exception as e:  # noqa: BLE001 - report, never crash the worker
        res = {"ok": False, "error": f"{type(e).__name__}: {e}"}
    msg = json.dumps({"id": rid, **res}, ensure_ascii=False)
    with _out:
        sys.stdout.write(msg + "\n")
        sys.stdout.flush()


def main():
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    with ThreadPoolExecutor(max_workers=8) as pool:
        for line in sys.stdin:
            if line.strip():
                pool.submit(_handle, line)


if __name__ == "__main__":
    main()
