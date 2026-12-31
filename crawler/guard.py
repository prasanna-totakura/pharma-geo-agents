"""SSRF guard: public http(s) only. Blocks localhost, private/internal ranges, cloud metadata, credentials
in URLs and non-default ports. Applied to the entered URL and to every redirect hop; without a proxy the
resolved IPs are checked again at connect time (blocks DNS rebinding)."""
from __future__ import annotations

import ipaddress
import re
from urllib.parse import urlsplit, urlunsplit


class BlockedUrlError(Exception):
    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


BLOCKED_HOST_RE = re.compile(r"(^|\.)(localhost|local|internal|intranet|corp|home|lan|localdomain|home\.arpa)$", re.I)
METADATA_HOSTS = {"metadata.google.internal", "metadata", "instance-data", "instance-data.ec2.internal"}


def is_public_ip(ip: str) -> bool:
    """True only for globally routable unicast addresses."""
    try:
        a = ipaddress.ip_address(ip.strip("[]").split("%")[0])
    except ValueError:
        return False
    if isinstance(a, ipaddress.IPv6Address) and a.ipv4_mapped:
        a = a.ipv4_mapped
    if a.is_multicast or a.is_unspecified or a.is_loopback or a.is_link_local or a.is_reserved:
        return False
    if isinstance(a, ipaddress.IPv4Address) and a in ipaddress.ip_network("100.64.0.0/10"):
        return False
    return a.is_global


def check_url(raw: str) -> str:
    """Validates a URL's shape (no DNS). Returns it without the fragment. Raises BlockedUrlError."""
    try:
        u = urlsplit(raw.strip())
        port = u.port
    except ValueError:
        raise BlockedUrlError("Not a valid URL.")
    scheme = u.scheme.lower()
    if scheme not in ("http", "https"):
        raise BlockedUrlError("Only http and https URLs can be crawled.")
    if u.username or u.password:
        raise BlockedUrlError("URLs with credentials are not allowed.")
    if port is not None and not ((scheme == "https" and port == 443) or (scheme == "http" and port == 80)):
        raise BlockedUrlError("Only the default ports (80/443) can be crawled.")
    host = (u.hostname or "").lower().rstrip(".")
    if not host:
        raise BlockedUrlError("Missing host.")
    try:
        ipaddress.ip_address(host)
        if not is_public_ip(host):
            raise BlockedUrlError("Private, local or reserved IP addresses are blocked.")
    except ValueError:
        # Numeric shorthands like "2130706433" or "0x7f.1" that some resolvers treat as IPs.
        if re.fullmatch(r"[0-9.]+", host) or re.fullmatch(r"0x[0-9a-f.]+", host, re.I):
            raise BlockedUrlError("Numeric host names are blocked.")
        if "." not in host or BLOCKED_HOST_RE.search(host) or host in METADATA_HOSTS:
            raise BlockedUrlError("Local or internal host names are blocked.")
    return urlunsplit((scheme, u.netloc, u.path or "/", u.query, ""))


def host_of(url: str) -> str:
    return (urlsplit(url).hostname or "").lower()


def same_site(a: str, b: str) -> bool:
    """Same site: identical host, or the www./bare variant of it."""
    strip = lambda h: re.sub(r"^www\.", "", h)
    return strip(host_of(a)) == strip(host_of(b))
