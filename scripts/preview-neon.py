"""Serve the production build with its same-origin API rewrite on localhost."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from http.client import HTTPSConnection
from urllib.parse import urlsplit
import json
from pathlib import Path

output = Path(".vercel/output")
routes = json.loads((output / "config.json").read_text())["routes"]
backend = next(urlsplit(r["dest"]).netloc for r in routes if r.get("src") == "/api/(.*)")

class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(output/"static"), **kwargs)

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self.proxy()
        super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self.proxy()
        self.send_error(404)

    def proxy(self):
        size = int(self.headers.get("Content-Length", 0))
        if size > 2 * 1024 * 1024:
            return self.send_error(413)
        headers = {k: self.headers[k] for k in ("Origin","Content-Type","Cookie") if k in self.headers}
        conn = HTTPSConnection(backend, timeout=25)
        try:
            conn.request(self.command, self.path, self.rfile.read(size) if size else None, headers)
            res = conn.getresponse()
            self.send_response(res.status)
            for k,v in res.getheaders():
                if k.lower() in {"content-type","set-cookie","cache-control"}:
                    self.send_header(k,v)
            self.end_headers()
            self.wfile.write(res.read())
        finally:
            conn.close()

ThreadingHTTPServer(("127.0.0.1",8419),Preview).serve_forever()
