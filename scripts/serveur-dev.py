"""Serveur de développement sans cache HTTP : python scripts/serveur-dev.py [port]  (défaut 8000)."""
import functools, http.server, os, sys

class SansCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

racine = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f'http://localhost:{port}/apps/mobile/  (racine : {racine})', flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(SansCache, directory=racine)).serve_forever()
