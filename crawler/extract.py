"""Page extraction with lxml. Every value keeps a CSS selector so it can be traced and verified.
Crawled text is untrusted data: it is stored and matched, never executed or followed as instructions.
Output keeps the `Extracted` shape used by lib/crawl (classification, evidence, generator)."""
from __future__ import annotations

import json
import re
from urllib.parse import urljoin

import lxml.html
from lxml import etree

DOC_RE = re.compile(
    r"^(?:(?:full |u\.s\. |us )?prescribing information|medication guide|patient information(?: leaflet)?|instructions for use"
    r"|summary of product characteristics|smpc|patient package insert|package leaflet|important facts(?: about [\w®™ -]+)?"
    r"|brief summary(?: of (?:prescribing|important) information)?)(?: (?:and|&) (?:medication guide|patient information|instructions for use))?$",
    re.I,
)
ID_RE = re.compile(r"^[A-Za-z][\w-]*$")
EXIT_TEXT = re.compile(
    r"\b(you are (now )?(about to )?(leav|go)ing|you are about to (go|leave)|leaving (this|the) (site|website)"
    r"|are you a (u\.s\. )?health ?care professional)", re.I)
_STRING = etree.XPath("string()")
VOID5_RE = re.compile(r"</?(?:source|track|wbr)\b[^>]*>", re.I)
# Content a browser does not render as elements (scripting on): <noscript> and <template> bodies.
INERT = {"noscript", "template"}
SEGMENT_TAGS = {"h1", "h2", "h3", "h4", "p", "li", "td", "th", "dt", "dd", "figcaption", "blockquote", "summary"}


def clean(s: str | None) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


def _tag(el) -> str:
    return el.tag.lower() if isinstance(el.tag, str) else ""


def _children(el):
    return [c for c in el if isinstance(c.tag, str)]


def text_of(el) -> str:
    """All descendant text nodes (no separators added), like the DOM's textContent."""
    return str(_STRING(el)) if el is not None else ""


def selector_of(el) -> str:
    """Short, stable-enough CSS path: nearest #id ancestor, then tag:nth-of-type steps."""
    parts: list[str] = []
    cur = el
    while cur is not None and _tag(cur) and _tag(cur) != "html" and len(parts) < 6:
        el_id = cur.get("id")
        if el_id and ID_RE.match(el_id):
            parts.insert(0, f"#{el_id}")
            break
        parent = cur.getparent()
        same = [c for c in _children(parent) if _tag(c) == _tag(cur)] if parent is not None else []
        parts.insert(0, f"{_tag(cur)}:nth-of-type({same.index(cur) + 1})" if len(same) > 1 else _tag(cur))
        cur = parent if parent is not None and _tag(parent) else None
    return " > ".join(parts)


def _attr_has(el, name: str, needle: str) -> bool:
    return needle in (el.get(name) or "").lower()


def _has_ancestor(el, tags: set[str]) -> bool:
    p = el.getparent()
    while p is not None:
        if _tag(p) in tags:
            return True
        p = p.getparent()
    return False


def _drop(el):
    """Remove an element but keep the text that follows it (lxml stores it on the element's tail)."""
    if el.getparent() is not None:
        el.drop_tree()


def _is_overlay(el) -> bool:
    t = _tag(el)
    if t in ("dialog",) or (el.get("role") or "").lower() in ("dialog", "alertdialog") or (el.get("aria-modal") or "").lower() == "true":
        return True
    cls, i = (el.get("class") or "").lower(), (el.get("id") or "").lower()
    for n in ("modal", "interstitial", "popup", "speedbump"):
        if n in cls or n in i:
            return True
    return "lightbox" in cls or "leaving" in i or "leaving" in cls or "exit-ramp" in cls


def remove_overlays(body) -> None:
    """Remove overlays: modal/dialog containers and short exit or HCP-gate interstitials (never the whole page)."""
    for el in [e for e in body.iter() if isinstance(e.tag, str) and _is_overlay(e)]:
        if _tag(el) in ("body", "html", "main"):
            continue
        if len(clean(text_of(el))) > 4000:  # a big container is page content, not an overlay
            continue
        _drop(el)
    for el in [e for e in body.iter() if _tag(e) in ("div", "section", "aside")]:
        t = clean(text_of(el))
        if len(t) < 600 and EXIT_TEXT.search(t) and el.xpath(".//a|.//button") and not el.xpath(".//main|.//article"):
            _drop(el)


def _microdata(html: str, url: str) -> list[str]:
    """Microdata items (extruct), converted to JSON-LD so they are validated like JSON-LD blocks."""
    try:
        from extruct.w3cmicrodata import MicrodataExtractor
        items = MicrodataExtractor().extract(html, base_url=url)
    except Exception:  # noqa: BLE001 - malformed microdata is reported as absent, never fatal
        return []

    def conv(it):
        if isinstance(it, list):
            return [conv(x) for x in it]
        if not isinstance(it, dict) or "type" not in it:
            return it
        types = it["type"] if isinstance(it["type"], list) else [it["type"]]
        names = [re.sub(r"^https?://schema\.org/", "", t) for t in types]
        node = {"@type": names[0] if len(names) == 1 else names}
        if it.get("id"):
            node["@id"] = it["id"]
        for k, v in (it.get("properties") or {}).items():
            node[k] = conv(v)
        return node

    out = []
    for it in items:
        types = it.get("type") if isinstance(it.get("type"), list) else [it.get("type") or ""]
        if any("schema.org" in t for t in types):
            out.append(json.dumps({"@context": "https://schema.org", **conv(it)}, ensure_ascii=False, indent=2))
    return out


TAG_MANAGER = re.compile(r"googletagmanager\.com|gtm\.js|tealium|adobedtm\.com|segment\.com/analytics", re.I)


def extract(html: str, page_url: str) -> dict:
    html = re.sub(r"^\s*<\?xml[^>]*\?>", "", html or "")
    # libxml2 (HTML4) does not know the HTML5 void elements <source>, <track> and <wbr> and nests what follows
    # inside them; they carry no text, so drop the tags to keep the tree (and selectors) as a browser builds it.
    html = VOID5_RE.sub("", html)
    try:
        doc = lxml.html.document_fromstring(html or "<html><body></body></html>")
    except (etree.ParserError, ValueError):
        doc = lxml.html.document_fromstring("<html><body></body></html>")

    def absu(h: str | None) -> str:
        if not h:
            return ""
        try:
            return urljoin(page_url, h.strip())
        except ValueError:
            return ""

    live = lambda tag: [e for e in doc.iter(tag) if not _has_ancestor(e, INERT)]
    jsonld = [s for s in (clean_ws(text_of(e)) for e in live("script") if (e.get("type") or "").strip().lower() == "application/ld+json") if s]
    microdata = _microdata(html, page_url) if "itemscope" in html else []
    title_el = next(doc.iter("title"), None)
    title = clean(text_of(title_el))
    iframes = [{"src": absu(e.get("src")), "title": clean(e.get("title")), "selector": selector_of(e)} for e in live("iframe") if e.get("src")]
    logo = None
    for e in live("img"):
        if (_has_ancestor(e, {"header"}) and _attr_has(e, "alt", "logo")) or _attr_has(e, "class", "logo") or \
                (e.getparent() is not None and any(_tag(a) == "a" and _attr_has(a, "class", "logo") for a in e.iterancestors())):
            logo = {"url": absu(e.get("src")), "selector": selector_of(e)}
            break
    has_password = any((e.get("type") or "").lower() == "password" for e in live("input"))
    anchors = [a for a in live("a") if a.get("href") is not None]
    doc_links: list[dict] = []
    for a in anchors:
        name = re.sub(r"\s*[(\[]?pdf[)\]]?$", "", clean(text_of(a)), flags=re.I)
        u = re.sub(r"#.*$", "", absu(a.get("href")))
        if not re.match(r"^https?:", u) or len(name) > 80 or any(d["url"] == u for d in doc_links):
            continue
        if DOC_RE.match(name):
            doc_links.append({"name": name, "url": u, "selector": selector_of(a)})
    links: list[str] = []
    for a in anchors:
        u = re.sub(r"#.*$", "", absu(a.get("href")))
        if re.match(r"^https?:", u) and u not in links:
            links.append(u)

    # Hidden dialogs, modals and "you are now leaving / HCP site" interstitials are not page content.
    for el in [e for e in doc.iter() if _tag(e) in ("script", "style", "noscript", "template", "svg") or
               (isinstance(e.tag, str) and (e.get("hidden") is not None or (e.get("aria-hidden") or "").lower() == "true"))]:
        _drop(el)
    for c in [c for c in doc.iter() if not isinstance(c.tag, str)]:  # comments / processing instructions
        _drop_comment(c)
    body = doc.find("body")
    if body is None:
        body = doc
    remove_overlays(body)

    # Breadcrumb: visible trail only.
    crumbs: list[dict] = []
    bc = None
    for e in doc.iter():
        if not isinstance(e.tag, str):
            continue
        if (_tag(e) == "nav" and _attr_has(e, "aria-label", "readcrumb")) or _attr_has(e, "class", "breadcrumb") or \
                (_tag(e) == "ol" and "BreadcrumbList" in (e.get("itemtype") or "")):
            bc = e
            break
    if bc is not None:
        for e in bc.iterdescendants():
            if _tag(e) not in ("li", "a"):
                continue
            if _tag(e) == "li" and e.xpath(".//a"):
                continue  # the <a> inside is visited
            name = clean(text_of(e))
            inner = e.xpath(".//a[@href]")
            href = absu(e.get("href")) or (absu(inner[0].get("href")) if inner else "") or page_url
            if name and len(name) < 80 and not any(c["name"] == name for c in crumbs):
                crumbs.append({"name": name, "url": href})

    # FAQ: <details><summary>, <dt>/<dd>, or question headings followed by an answer.
    faq: list[dict] = []
    for e in doc.iter("details"):
        s = e.find(".//summary")
        q = clean(text_of(s))
        a = clean("".join(t for t in _text_excluding(e, s)))
        if q.endswith("?") and a:
            faq.append({"q": q, "a": a, "selector": selector_of(e)})
    for e in doc.iter("dt"):
        q = clean(text_of(e))
        nxt = e.getnext()
        while nxt is not None and not isinstance(nxt.tag, str):
            nxt = nxt.getnext()
        a = clean(text_of(nxt)) if nxt is not None and _tag(nxt) == "dd" else ""
        if q.endswith("?") and a:
            faq.append({"q": q, "a": a, "selector": selector_of(e)})
    for e in [x for x in doc.iter() if _tag(x) in ("h2", "h3", "h4", "button")]:
        q = clean(text_of(e))
        if not q.endswith("?") or len(q) > 200 or any(f["q"] == q for f in faq):
            continue
        ans = ""
        for sib in e.itersiblings():
            if not isinstance(sib.tag, str):
                continue
            if _tag(sib) in ("h2", "h3", "h4", "button"):
                break
            if _tag(sib) in ("p", "ul", "ol", "div"):
                ans = clean(text_of(sib))
                break
        if ans:
            faq.append({"q": q, "a": ans, "selector": selector_of(e)})

    # Visible text and segments (scripts, styles, hidden elements and overlays already excluded).
    segments: list[dict] = []
    for e in body.iterdescendants():
        if len(segments) >= 400:
            break
        t = _tag(e)
        if not (t in SEGMENT_TAGS or (t in ("small", "p") and _has_ancestor(e, {"footer"}))):
            continue
        if t == "li" and e.xpath(".//p|.//li"):
            continue
        txt = clean(text_of(e))
        if len(txt) < 2:
            continue
        segments.append({"id": f"s{len(segments) + 1}", "selector": selector_of(e), "text": txt[:600], "tag": t})
    text = clean(text_of(body))[:60_000]
    h1s_all = [clean(text_of(e)) for e in doc.iter("h1")]
    robots_meta = next((m.get("content") or "" for m in doc.iter("meta") if (m.get("name") or "").lower() == "robots"), "")
    meta = lambda attr, val: next((m.get("content") or "" for m in doc.iter("meta") if (m.get(attr) or "").lower() == val), "")
    canonical = next((l.get("href") for l in doc.iter("link") if "canonical" in (l.get("rel") or "").lower().split()), None)
    return {
        "title": title, "h1": h1s_all[0] if h1s_all else "", "h1Count": len(h1s_all), "h1s": [h for h in h1s_all if h],
        "canonical": absu(canonical), "metaDescription": clean(meta("name", "description")),
        "siteName": clean(meta("property", "og:site_name")), "noindex": "noindex" in robots_meta.lower(),
        "lang": clean(doc.get("lang") or doc.get("{http://www.w3.org/XML/1998/namespace}lang") or ""),
        "text": text, "segments": segments, "crumbs": crumbs, "faq": faq[:50], "jsonld": jsonld + microdata,
        "microdataItems": len(microdata), "links": links, "docLinks": doc_links[:10], "hasPasswordField": has_password,
        "iframes": iframes, **({"logo": logo} if logo else {}),
        # Library X7: a tag manager loads (JSON-LD added only through it is invisible to many AI crawlers).
        "tagManager": bool(TAG_MANAGER.search(html)),
    }


def clean_ws(s: str) -> str:
    return s.strip()


def _drop_comment(c):
    p = c.getparent()
    if p is None:
        return
    # Keep the comment's tail text.
    if c.tail:
        prev = c.getprevious()
        if prev is not None:
            prev.tail = (prev.tail or "") + c.tail
        else:
            p.text = (p.text or "") + c.tail
    p.remove(c)


def _text_excluding(el, skip):
    """Text of el without the subtree `skip` (its tail text is kept)."""
    if el.text:
        yield el.text
    for c in el:
        if c is skip:
            if c.tail:
                yield c.tail
            continue
        if isinstance(c.tag, str):
            yield from _text_excluding(c, skip)
        if c.tail and c is not skip:
            yield c.tail
