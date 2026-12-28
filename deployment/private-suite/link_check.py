#!/usr/bin/env python3
"""Validate static internal references; optional bounded external HTTP status probes."""
import argparse, concurrent.futures, http.client, json, re, urllib.error, urllib.request
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

class Document(HTMLParser):
    def __init__(self, source):
        super().__init__(); self.ids=set(); self.refs=[]; self.feed(source)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if "id" in a:self.ids.add(a["id"])
        for key in ("href","src"):
            if key in a:self.refs.append(a[key])

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--release",type=Path,required=True); p.add_argument("--report",type=Path,required=True)
    p.add_argument("--browser-report",type=Path); p.add_argument("--external",action="store_true")
    a=p.parse_args()
    m=json.loads((a.release/"manifest.json").read_text()); docs={e["port"]:Document((a.release/e["id"]/"index.html").read_text()) for e in m["entries"]}
    ports={e["port"]:e["id"] for e in m["entries"]}; broken=[]; external=set(); n=0
    for port,doc in docs.items():
        for ref in doc.refs:
            u=urlsplit(urljoin(f"http://127.0.0.1:{port}/",ref))
            if u.hostname=="127.0.0.1":
                n+=1
                if u.port not in ports or (u.fragment and u.fragment not in docs[u.port].ids) or (u.path not in ("/","/index.html") and f"{ports[u.port]}{u.path}" not in m["sha256"]):broken.append({"app":ports[port],"ref":ref})
            elif u.scheme in ("https","http") and u.hostname:external.add(u.geturl())
            else:broken.append({"app":ports[port],"ref":ref})
    if a.browser_report:
        external.update(json.loads(a.browser_report.read_text())["external_links"])
    def probe(u):
        # Only external fixed HTTP(S) URLs from static HTML or fictional browser smoke runs.
        try:
            req=urllib.request.Request(u,method="HEAD",headers={"User-Agent":"OpenAccessUK-LinkCheck/1.0"})
            with urllib.request.urlopen(req,timeout=8) as r:
                return {"url":u,"status":r.status,"final":r.url}
        except urllib.error.HTTPError as e:return {"url":u,"status":e.code,"final":e.url}
        except (OSError,ValueError) as e:return {"url":u,"status":"unverified","detail":str(e)[:300]}
    out={"internal_references":n,"broken_internal":broken,"external_links":sorted(external),"external_status":[]}
    if a.external:
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:out["external_status"]=list(pool.map(probe,sorted(external)))
    a.report.write_text(json.dumps(out,indent=2)+"\n")
    print(n,"internal references;",len(broken),"broken;",len(external),"external links inventoried")
    if broken:raise SystemExit(1)
if __name__=="__main__":main()
