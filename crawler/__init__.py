"""Schema Intelligence crawler (Python, open source: httpx, lxml, protego, extruct, w3lib).

Fetches public pages only, respects robots.txt, sends no cookies or credentials and treats page text as
untrusted data. Next.js talks to it through a JSON-lines worker (crawler/__main__.py, lib/crawl/python.ts).
"""
