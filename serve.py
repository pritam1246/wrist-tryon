#!/usr/bin/env python3
"""Local server for WristAR. Sends no-cache headers so the browser always loads the latest code."""
import http.server, sys, os, functools

class NoCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()
    def log_message(self, *a):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
root = os.path.dirname(os.path.abspath(__file__))
handler = functools.partial(NoCache, directory=root)
print(f"WristAR running at http://localhost:{port}  (close this window to stop)")
http.server.ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
