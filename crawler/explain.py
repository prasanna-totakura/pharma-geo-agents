"""Plain-language reasons why a site or page could not be reached, so the analyst knows whether to fix the
URL, the network, or accept the site's block."""
from __future__ import annotations

import re
import socket
import ssl

import httpx

from .guard import BlockedUrlError

HTTP = {
    400: "the site rejected the request as malformed",
    401: "the page requires a login (no credentials are sent)",
    403: "the site refused access to automated requests (HTTP 403 Forbidden)",
    404: "the page does not exist (HTTP 404 Not Found); check the URL",
    405: "the site does not allow this kind of request",
    406: "the site refused to return an HTML page",
    408: "the site timed out waiting for the request",
    410: "the page has been removed (HTTP 410 Gone)",
    429: "the site is rate-limiting requests (HTTP 429 Too Many Requests); try again later or lower the page limit",
    451: "the page is unavailable for legal reasons in this region (HTTP 451)",
    500: "the site had an internal server error (HTTP 500)",
    502: "the site's gateway returned an error (HTTP 502)",
    503: "the site is unavailable or blocking automated requests (HTTP 503)",
    504: "the site's gateway timed out (HTTP 504)",
}


def bot_wall(body: str) -> str | None:
    """Bot-protection / challenge pages (Cloudflare, Akamai, Imperva, PerimeterX, DataDome)."""
    b = body[:30000]
    if re.search(r"cf-chl|challenge-platform|<title>Just a moment|Attention Required! \| Cloudflare|cf-ray", b, re.I):
        return "Cloudflare bot protection"
    if re.search(r"Access Denied[\s\S]{0,400}Reference #|akamai|edgesuite", b, re.I):
        return "Akamai bot protection"
    if re.search(r"Incapsula|_Incapsula_Resource|imperva", b, re.I):
        return "Imperva bot protection"
    if re.search(r"px-captcha|perimeterx|_pxhd", b, re.I):
        return "PerimeterX bot protection"
    if re.search(r"datadome", b, re.I):
        return "DataDome bot protection"
    if re.search(r"captcha", b, re.I) and len(b) < 20000:
        return "a CAPTCHA check"
    return None


def explain_status(status: int, body: str = "") -> str:
    wall = bot_wall(body)
    base = HTTP.get(status) or (f"the site returned a server error (HTTP {status})" if status >= 500 else f"the site returned HTTP {status}")
    if wall and status in (403, 429, 503, 401, 406):
        return (f"HTTP {status}: the site is protected by {wall}, which blocks automated crawlers. The page cannot be "
                "audited from here; ask the site owner to allow the crawler, or check the page manually.")
    return f"HTTP {status}: {base}."


ERRNO = {
    "ECONNREFUSED": "the server refused the connection",
    "ECONNRESET": "the site closed the connection (it may block automated requests)",
    "EPIPE": "the site closed the connection (it may block automated requests)",
    "ETIMEDOUT": "the server did not respond in time",
    "EHOSTUNREACH": "the server cannot be reached from this network",
    "ENETUNREACH": "the network to this server is unreachable",
}


def _chain(e: BaseException):
    seen = 0
    while e is not None and seen < 6:
        yield e
        e = e.__cause__ or e.__context__
        seen += 1


def explain_error(e: BaseException) -> str:
    """Reason for a raised fetch error (network, DNS, TLS, proxy, timeout, guard)."""
    if isinstance(e, BlockedUrlError):
        return e.reason
    chain = list(_chain(e))
    text = " | ".join(f"{type(c).__name__}: {c}" for c in chain)
    proxy = re.search(r"(\d{3}) (?:Forbidden|Proxy Authentication Required|[A-Za-z ]+)", text) if any(isinstance(c, httpx.ProxyError) for c in chain) else None
    if any(isinstance(c, httpx.ProxyError) for c in chain):
        code = proxy.group(1) if proxy else ""
        if code in ("403", "407") or not code:
            return ("the network this app runs on does not allow this host (the outbound proxy refused the connection). "
                    "Allow the host in the network settings of the environment running the app, or run the app on a network that can reach it.")
        return f"the outbound proxy could not connect to this host (proxy HTTP {code})."
    for c in chain:
        if isinstance(c, socket.gaierror) or re.search(r"Name or service not known|nodename nor servname|getaddrinfo failed|No address associated", str(c)):
            if getattr(c, "errno", None) == socket.EAI_AGAIN or "Temporary failure" in str(c):
                return "the domain name could not be resolved right now (temporary DNS failure). Try again."
            return "the domain name could not be found (DNS lookup failed). Check the spelling, or whether the site exists."
        if isinstance(c, ssl.SSLCertVerificationError):
            msg = str(c)
            if "expired" in msg:
                return "the site's security certificate has expired."
            if "self-signed" in msg or "self signed" in msg:
                return "the site uses a self-signed security certificate."
            if "Hostname mismatch" in msg or "doesn't match" in msg:
                return "the site's security certificate does not match the domain name."
            return "the secure (TLS) connection failed: the site's certificate could not be verified."
        if isinstance(c, ConnectionRefusedError):
            return f"{ERRNO['ECONNREFUSED']}."
        if isinstance(c, ConnectionResetError) or isinstance(c, httpx.RemoteProtocolError):
            return f"{ERRNO['ECONNRESET']}."
        if isinstance(c, OSError) and c.errno is not None:
            import errno as _errno
            name = _errno.errorcode.get(c.errno, "")
            if name in ERRNO:
                return f"{ERRNO[name]}."
    if any(isinstance(c, httpx.ConnectTimeout) for c in chain):
        return "the server did not accept the connection in time."
    if any(isinstance(c, (httpx.ReadTimeout, httpx.TimeoutException)) for c in chain):
        return "the server accepted the connection but did not answer in time."
    if re.search(r"certificate|SSL|TLS", text, re.I):
        return "the secure (TLS) connection failed: the site's certificate could not be verified."
    if re.search(r"timed? ?out", text, re.I):
        return "the server did not respond in time."
    msg = str(chain[-1]) if chain else ""
    return f"network error ({type(chain[0]).__name__}){': ' + msg if msg else ''}. The site could not be reached."
