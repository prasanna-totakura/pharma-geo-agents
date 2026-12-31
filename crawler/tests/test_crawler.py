"""Python crawler unit tests (SAMPLE DATA only). Run: .venv/bin/python -m unittest discover -s crawler/tests -t ."""
import gzip
import socket
import ssl
import unittest
from unittest import mock

import httpx

from crawler.explain import bot_wall, explain_error, explain_status
from crawler.extract import extract
from crawler.fetch import GuardedBackend
from crawler.guard import BlockedUrlError, check_url, is_public_ip, same_site
from crawler.robots import allowed
from crawler.sitemap import _locs


def chained(outer: Exception, cause: BaseException) -> Exception:
    outer.__cause__ = cause
    return outer


class Guard(unittest.TestCase):
    BLOCKED = ["http://localhost/", "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.1/", "http://172.16.0.1/",
               "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://metadata.google.internal/",
               "http://intranet/", "http://app.local/", "http://2130706433/", "file:///etc/passwd", "ftp://example.com/",
               "javascript:alert(1)", "https://user:pw@example.com/", "https://example.com:8443/", "http://0.0.0.0/", "http://100.64.0.1/"]

    def test_blocks(self):
        for u in self.BLOCKED:
            with self.subTest(u=u), self.assertRaises(BlockedUrlError):
                check_url(u)

    def test_allows(self):
        for u in ["https://www.example.com/", "http://example.org/a?b=1", "https://93.184.216.34/"]:
            check_url(u)

    def test_public_ip(self):
        self.assertTrue(is_public_ip("8.8.8.8"))
        self.assertFalse(is_public_ip("fd00::1"))
        self.assertFalse(is_public_ip("::ffff:10.0.0.1"))

    def test_same_site(self):
        self.assertTrue(same_site("https://www.a.com/x", "https://a.com"))
        self.assertFalse(same_site("https://b.com/", "https://a.com"))

    def test_dns_answer_checked_at_connect_time(self):
        """Direct connections (no proxy, as on a laptop): a name that resolves to loopback is refused."""
        fake = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 443))]
        with mock.patch("socket.getaddrinfo", return_value=fake), self.assertRaises(BlockedUrlError):
            GuardedBackend().connect_tcp("rebind.example.com", 443)


class Reasons(unittest.TestCase):
    def test_network_failures(self):
        self.assertRegex(explain_error(chained(httpx.ConnectError("x"), socket.gaierror(socket.EAI_NONAME, "Name or service not known"))),
                         "domain name could not be found")
        self.assertRegex(explain_error(chained(httpx.ConnectError("x"), ConnectionRefusedError(111, "refused"))), "refused the connection")
        self.assertRegex(explain_error(httpx.ConnectTimeout("t")), "did not accept the connection in time")
        cert = ssl.SSLCertVerificationError(1, "[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: certificate has expired")
        self.assertRegex(explain_error(chained(httpx.ConnectError("x"), cert)), "certificate has expired")

    def test_proxy_refusal_is_a_network_setting(self):
        self.assertRegex(explain_error(httpx.ProxyError("403 Forbidden")), "network this app runs on does not allow this host")

    def test_guard_reason_passes_through(self):
        self.assertEqual(explain_error(BlockedUrlError("Redirects outside the domain in scope (to x.com).")),
                         "Redirects outside the domain in scope (to x.com).")

    def test_bot_walls_and_statuses(self):
        cf = '<html><head><title>Just a moment...</title></head><body><div id="cf-chl"></div></body></html>'
        self.assertEqual(bot_wall(cf), "Cloudflare bot protection")
        self.assertRegex(explain_status(403, cf), "Cloudflare bot protection, which blocks automated crawlers")
        self.assertRegex(explain_status(404), "does not exist")
        self.assertRegex(explain_status(429), "rate-limiting")

    def test_never_bare(self):
        self.assertNotEqual(explain_error(httpx.ConnectError("")), "")


PAGE = """<!doctype html><html><head><title> CARDIVEX | Sample </title><link rel="canonical" href="/cardivex">
<meta name="description" content="Sample page"><script type="application/ld+json">{"@type":"WebPage"}</script></head>
<body><header><img alt="Sample logo" src="/logo.png"></header>
<nav aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li>Cardivex</li></ol></nav>
<h1>CARDIVEX<!-- note --> (cardivastatin)</h1><p>Used to <b>lower</b> cholesterol.</p>
<div class="modal"><h1>You are now leaving</h1><a href="https://x.example">OK</a></div>
<details><summary>What is CARDIVEX?</summary><p>A sample medicine.</p></details>
<h3>How do I take it?</h3><p>Once a day.</p>
<ul><li>One</li><li><p>Two</p></li></ul>
<div itemscope itemtype="https://schema.org/Organization"><span itemprop="name">Sample Pharma</span></div>
<footer><a href="/pdf/pi.pdf">Prescribing Information (PDF)</a><small>© 2026 Sample</small></footer></body></html>"""


class Extraction(unittest.TestCase):
    def setUp(self):
        self.x = extract(PAGE, "https://www.sample.example/cardivex")

    def test_basics(self):
        x = self.x
        self.assertEqual(x["title"], "CARDIVEX | Sample")
        self.assertEqual(x["h1s"], ["CARDIVEX (cardivastatin)"])  # the modal H1 is excluded, comments dropped
        self.assertEqual(x["canonical"], "https://www.sample.example/cardivex")
        self.assertEqual(x["metaDescription"], "Sample page")
        self.assertIn("Used to lower cholesterol.", x["text"])
        self.assertNotIn("You are now leaving", x["text"])

    def test_selectors_and_faq(self):
        x = self.x
        self.assertEqual([f["q"] for f in x["faq"]], ["What is CARDIVEX?", "How do I take it?"])
        self.assertEqual(x["faq"][0]["a"], "A sample medicine.")
        seg = next(s for s in x["segments"] if s["text"].startswith("Used to"))
        self.assertEqual(seg["selector"], "body > p:nth-of-type(1)")
        self.assertNotIn("Two", [s["text"] for s in x["segments"] if s["tag"] == "li"])  # li holding a <p> is skipped

    def test_links_docs_crumbs_logo_microdata(self):
        x = self.x
        self.assertEqual(x["docLinks"][0]["name"], "Prescribing Information")
        self.assertEqual(x["docLinks"][0]["url"], "https://www.sample.example/pdf/pi.pdf")
        self.assertEqual([c["name"] for c in x["crumbs"]], ["Home", "Cardivex"])
        self.assertEqual(x["logo"]["url"], "https://www.sample.example/logo.png")
        self.assertEqual(x["microdataItems"], 1)
        self.assertIn('"Organization"', x["jsonld"][-1])

    def test_untrusted_or_broken_html(self):
        self.assertEqual(extract("", "https://a.example/")["text"], "")
        self.assertEqual(extract('<?xml version="1.0" encoding="utf-8"?><html><body><p>Hi</p></body></html>', "https://a.example/")["text"], "Hi")


class RobotsAndSitemap(unittest.TestCase):
    def test_robots(self):
        txt = "User-agent: *\nDisallow: /private/\n"
        self.assertEqual(allowed(txt, ["https://a.example/safety", "https://a.example/private/x"], "SchemaIntelligenceBot/0.1"), [True, False])

    def test_sitemap_index_and_gzip(self):
        xml = b'<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://a.example/x</loc></url></urlset>'
        self.assertEqual(_locs(gzip.compress(xml)), ([], ["https://a.example/x"]))
        idx = b'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>https://a.example/s2.xml</loc></sitemap></sitemapindex>'
        self.assertEqual(_locs(idx), (["https://a.example/s2.xml"], []))

    def test_no_external_entities(self):
        xxe = b'<?xml version="1.0"?><!DOCTYPE u [<!ENTITY e SYSTEM "file:///etc/passwd">]><urlset><url><loc>&e;</loc></url></urlset>'
        self.assertNotIn("root:", "".join(_locs(xxe)[1]))


if __name__ == "__main__":
    unittest.main()
