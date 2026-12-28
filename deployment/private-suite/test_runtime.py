#!/usr/bin/env python3
"""Dependency-free integration checks for the private distributable."""
import argparse, http.client, importlib.util, json, subprocess, sys, tempfile, time, unittest
from pathlib import Path

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--release",type=Path,required=True); a=ap.parse_args()
    root=a.release.resolve(); m=json.loads((root/"manifest.json").read_text())
    server=subprocess.Popen([sys.executable,str(root/"serve.py")],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    def request(port,path="/",method="GET",host=None):
        c=http.client.HTTPConnection("127.0.0.1",port,timeout=3)
        try:
            c.request(method,path,headers={"Host":host or f"127.0.0.1:{port}"})
            r=c.getresponse(); return r.status,dict(r.getheaders()),r.read()
        finally:c.close()
    try:
        banner=server.stdout.readline().strip()
        assert "private launcher" in banner,banner
        checks=0
        for e in m["entries"]:
            port=e["port"]; prefix=e["id"]+"/"
            for rel in m["sha256"]:
                if not rel.startswith(prefix):continue
                route="/"+rel[len(prefix):]
                status,h,body=request(port,route)
                assert status==200 and body==(root/rel).read_bytes(),(port,route,status)
                assert h["Cache-Control"]=="no-store" and h["X-Content-Type-Options"]=="nosniff"
                assert "connect-src 'none'" in h["Content-Security-Policy"] and "frame-ancestors 'none'" in h["Content-Security-Policy"]
                assert "Access-Control-Allow-Origin" not in h
                assert request(port,route,"HEAD")[2]==b""
                checks+=1
            for bad in ["/../serve.py","/%2e%2e/serve.py","/manifest.json","/serve.py","/src/","/?private=secret","/launcher/index.html","/foi-tracker/src/app.js"]:
                assert request(port,bad)[0]==404,(port,bad)
                checks+=1
            assert request(port,host="example.invalid")[0]==421; checks+=1
            assert request(port,method="POST")[0]==405; checks+=1
        # Another server cannot silently claim already-used ports.
        collision=subprocess.run([sys.executable,str(root/"serve.py")],capture_output=True,text=True,timeout=10)
        assert collision.returncode!=0 and "Address already in use" in collision.stderr
        checks+=1
        print(f"{checks} HTTP/asset/negative checks passed across {len(m['entries'])} origins")
    finally:
        server.terminate(); server.wait(timeout=10)

if __name__=="__main__":main()
