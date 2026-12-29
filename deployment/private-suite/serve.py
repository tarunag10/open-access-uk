#!/usr/bin/env python3
"""Loopback-only, read-only static HTTP service; one origin per application."""
import argparse, hashlib, json, mimetypes, signal, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HOST = "127.0.0.1"
BASE = 18740
CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"

def load(root):
    m=json.loads((root/"manifest.json").read_text())
    if m["schema"]!=1 or m["bind"]!=HOST or len(m["entries"])!=13 or [x["port"] for x in m["entries"]]!=list(range(BASE,BASE+13)):
        raise ValueError("invalid manifest/listener configuration")
    ids=[x["id"] for x in m["entries"]]
    if ids[0]!="launcher" or len(set(ids))!=13 or any(not s or not all(c.isascii() and (c.isalnum() or c=="-") for c in s) for s in ids):
        raise ValueError("invalid application IDs")
    expected={"serve.py"}
    for s in ids:
        expected.update(f"{s}/{p}" for p in (["index.html","styles.css"] if s=="launcher" else ["index.html","styles.css","private.css","src/app.js","LICENSE"]))
    if set(m["sha256"])!=expected:
        raise ValueError("unexpected runtime files")
    for rel,hashvalue in m["sha256"].items():
        p=root/rel
        if not p.is_file() or any(q.is_symlink() for q in [p,*[a for a in p.parents if a!=root and root in a.parents]]) or hashlib.sha256(p.read_bytes()).hexdigest()!=hashvalue:
            raise ValueError("integrity check failed: "+rel)
    return m

def handler(files, port):
    class Handler(BaseHTTPRequestHandler):
        protocol_version="HTTP/1.0"
        def log_message(self,*args):
            pass  # Never record URL query strings, form contents, or identifiers.
        def send_security_headers(self,status,mime,length):
            self.send_response(status)
            self.send_header("Content-Type",mime)
            self.send_header("Content-Length",str(length))
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Security-Policy",CSP)
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("X-Frame-Options","DENY")
            self.send_header("Referrer-Policy","no-referrer")
            self.send_header("Cross-Origin-Resource-Policy","same-origin")
            self.end_headers()
        def respond(self,head=False):
            if self.headers_in_host()!=[f"{HOST}:{port}"]:
                self.send_security_headers(421,"text/plain",0); return
            # Exact allowlist: no decoding, traversal, directory index, query, or cross-app path.
            if self.path=="/": path="/index.html"
            else: path=self.path
            data=files.get(path)
            if data is None:
                self.send_security_headers(404,"text/plain",0); return
            mime="text/javascript" if path.endswith(".js") else mimetypes.guess_type(path)[0] or "text/plain"
            self.send_security_headers(200,mime+("; charset=utf-8" if mime.startswith("text/") else ""),len(data))
            if not head: self.wfile.write(data)
        def headers_in_host(self):
            return self.headers.get_all("Host",[])
        def do_GET(self): self.respond()
        def do_HEAD(self): self.respond(True)
        def reject(self):
            self.send_security_headers(405,"text/plain",0)
        do_POST=do_PUT=do_DELETE=do_PATCH=do_OPTIONS=do_TRACE=do_CONNECT=reject
    return Handler

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root",type=Path,default=Path(__file__).resolve().parent)
    ap.add_argument("--check",action="store_true")
    args=ap.parse_args(); root=args.root.resolve(); manifest=load(root)
    if args.check:
        print("Verified",len(manifest["sha256"]),"runtime file hashes"); return
    servers=[]; threads=[]; stop=threading.Event()
    try:
        for entry in manifest["entries"]:
            prefix=entry["id"]+"/"
            files={"/"+p[len(prefix):]:(root/p).read_bytes() for p in manifest["sha256"] if p.startswith(prefix)}
            servers.append(ThreadingHTTPServer((HOST,entry["port"]),handler(files,entry["port"])))
        for s in servers:
            t=threading.Thread(target=s.serve_forever,daemon=True); t.start(); threads.append(t)
        for sig in [signal.SIGTERM,signal.SIGINT]: signal.signal(sig,lambda *_:stop.set())
        print(f"Open Access UK private launcher: http://{HOST}:{BASE}/",flush=True)
        stop.wait()
    finally:
        for s,t in zip(servers,threads): s.shutdown(); t.join()
        for s in servers: s.server_close()

if __name__=="__main__": main()
