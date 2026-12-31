"""Safe fetcher (httpx): overall timeout, size cap, manual redirects with every hop re-checked, no cookies
or credentials sent. Without a proxy, every connection's resolved IPs are checked at connect time (blocks
DNS rebinding). Behind an HTTPS proxy the proxy resolves names; the hostname/IP-literal checks still apply."""
from __future__ import annotations

import os
import re
import socket
import ssl
import time
import urllib.request
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlsplit

import httpcore
import httpx

from .guard import BlockedUrlError, check_url, is_public_ip, same_site

LOGIN_PATH_RE = re.compile(r"/(log-?in|sign-?in|signin|auth|sso|account/login|oauth)(/|$|\?)", re.I)
DEFAULT_ACCEPT = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5"


@dataclass
class FetchOptions:
    user_agent: str
    timeout_ms: int = 10_000
    max_bytes: int = 3_000_000
    scope_url: str | None = None
    accept: str = DEFAULT_ACCEPT
    # Tests only: allow loopback (fixture server). Never set from user input or env.
    allow_private_for_tests: bool = False


@dataclass
class FetchResult:
    url: str
    final_url: str
    status: int
    content_type: str
    body: str
    redirects: list[str] = field(default_factory=list)
    login_gated: bool = False
    raw: bytes = b""

    def to_json(self):
        return {"url": self.url, "finalUrl": self.final_url, "status": self.status, "contentType": self.content_type,
                "body": self.body, "redirects": self.redirects, "loginGated": self.login_gated}


class GuardedBackend(httpcore.SyncBackend):
    """Resolves the host, refuses non-public addresses, then connects to the checked IP (TLS SNI keeps the name)."""

    def connect_tcp(self, host, port, timeout=None, local_address=None, socket_options=None):
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        addrs = [i[4][0] for i in infos]
        if not addrs or any(not is_public_ip(a) for a in addrs):
            raise BlockedUrlError("Host resolves to a non-public address.")
        return super().connect_tcp(addrs[0], port, timeout, local_address, socket_options)


def _ssl_context() -> ssl.SSLContext:
    cafile = os.environ.get("SSL_CERT_FILE") or os.environ.get("REQUESTS_CA_BUNDLE")
    if cafile and os.path.exists(cafile):
        return ssl.create_default_context(cafile=cafile)
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


_clients: dict[str, httpx.Client] = {}


def _client(kind: str, proxy: str | None = None) -> httpx.Client:
    key = f"{kind}:{proxy or ''}"
    if key in _clients:
        return _clients[key]
    common = dict(follow_redirects=False, trust_env=False, cookies=None, http2=False)
    if kind == "test":
        c = httpx.Client(**common)
    elif kind == "proxy":
        c = httpx.Client(proxy=proxy, verify=_ssl_context(), **common)
    else:
        t = httpx.HTTPTransport(verify=_ssl_context())
        t._pool._network_backend = GuardedBackend()  # connect-time IP check
        c = httpx.Client(transport=t, **common)
    _clients[key] = c
    return c


def _client_for(url: str, test: bool) -> httpx.Client:
    if test:
        return _client("test")
    scheme = urlsplit(url).scheme
    proxies = urllib.request.getproxies()
    proxy = proxies.get(scheme) or proxies.get("https") or proxies.get("all")
    host = urlsplit(url).hostname or ""
    if proxy and not urllib.request.proxy_bypass(host):
        return _client("proxy", proxy)
    return _client("direct")


def _decode(raw: bytes, content_type: str) -> str:
    m = re.search(r"charset=([\w-]+)", content_type, re.I)
    enc = m.group(1) if m else None
    if not enc:
        m = re.search(rb"<meta[^>]+charset=[\"']?([\w-]+)", raw[:4096], re.I)
        enc = m.group(1).decode("ascii", "ignore") if m else "utf-8"
    try:
        return raw.decode(enc, errors="replace")
    except LookupError:
        return raw.decode("utf-8", errors="replace")


def _off_scope_message(status: int, nxt: str) -> str:
    n = urlsplit(nxt)
    host = n.hostname or ""
    if re.search(r"maint|outage|unavailable|coming-soon", n.path, re.I):
        kind = " It looks like a maintenance page: the site may be temporarily offline."
    elif status in (301, 308):
        kind = (f" This is a permanent redirect (HTTP {status}): the site has probably moved. To audit it, add {host} "
                f"to Domains in scope or start the audit from https://{host}/.")
    else:
        kind = f" To audit the target, add {host} to Domains in scope."
    where = host if n.path in ("", "/") else f"{host}{n.path}"
    return f"Redirects outside the domain in scope (to {where}).{kind}"


def safe_fetch(raw: str, o: FetchOptions) -> FetchResult:
    try:
        return _fetch_once(raw, o)
    except BlockedUrlError:
        raise
    except Exception as first:
        # Browsers upgrade http to https: when an http:// URL fails at the network level, try https:// once.
        if re.match(r"^http://", raw, re.I):
            try:
                return _fetch_once(re.sub(r"^http:", "https:", raw, flags=re.I), o)
            except Exception:
                pass
        raise first


def _fetch_once(raw: str, o: FetchOptions) -> FetchResult:
    test = o.allow_private_for_tests
    check = (lambda u: u) if test else check_url
    url = check(raw)
    redirects: list[str] = []
    deadline = time.monotonic() + o.timeout_ms / 1000
    headers = {"user-agent": o.user_agent, "accept": o.accept, "accept-language": "en"}

    def remaining() -> float:
        left = deadline - time.monotonic()
        if left <= 0:
            raise BlockedUrlError(f"Timed out after {o.timeout_ms // 1000} s.")
        return left

    for _hop in range(6):
        client = _client_for(url, test)
        try:
            with client.stream("GET", url, headers=headers, timeout=httpx.Timeout(remaining())) as res:
                loc = res.headers.get("location")
                if 300 <= res.status_code < 400 and loc:
                    nxt = urljoin(url, loc.strip())
                    nxt = check(nxt)  # SSRF after redirect
                    if o.scope_url and not same_site(nxt, o.scope_url):
                        raise BlockedUrlError(_off_scope_message(res.status_code, nxt))
                    if LOGIN_PATH_RE.search(urlsplit(nxt).path):
                        return FetchResult(raw, nxt, res.status_code, "", "", [*redirects, nxt], True)
                    redirects.append(nxt)
                    url = nxt
                    continue
                ctype = res.headers.get("content-type", "")
                chunks, size = [], 0
                for chunk in res.iter_bytes():
                    remaining()
                    size += len(chunk)
                    if size > o.max_bytes:
                        break
                    chunks.append(chunk)
                data = b"".join(chunks)
                body = _decode(data, ctype)
                gated = res.status_code == 401 or (res.status_code == 403 and re.search(r"log ?in|sign ?in", body[:20000], re.I) is not None)
                return FetchResult(raw, url, res.status_code, ctype, body, redirects, gated, data)
        except httpx.TimeoutException:
            if time.monotonic() >= deadline:
                raise BlockedUrlError(f"Timed out after {o.timeout_ms // 1000} s.")
            raise
        except httpx.ConnectError as e:
            # Surface the guard's refusal raised inside the connection backend.
            c = e.__cause__ or e.__context__
            while c is not None:
                if isinstance(c, BlockedUrlError):
                    raise c
                c = c.__cause__ or c.__context__
            raise
    raise BlockedUrlError("Too many redirects.")
