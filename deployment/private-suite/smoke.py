#!/usr/bin/env python3
"""Real Chromium smoke checks on the installed loopback suite; no public navigation."""
import argparse, json, os, re, shutil, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT="http://127.0.0.1:18740/"
FIXTURES={
 "foi-tracker":{"authority":"Fictional Council","subject":"Synthetic records","sentDate":"2026-11-03"},
 "batch-foi":{"subject":"Synthetic batch","sentDate":"2026-11-03","customAuthority":"Fictional Council"},
 "deadline-cascade":{"startDate":"2026-11-03","cascadeName":"Synthetic timeline"},
 "uc-sanctions":{"claimantName":"Fictional Person","decisionDate":"2026-11-03"},
 "benefits-appeals":{"decisionDate":"2026-11-03","appealName":"Fictional Person"},
 "immigration-complaints":{"complainantName":"Fictional Person","description":"Synthetic complaint"},
 "nhs-complaints-tracker":{"organisationName":"Fictional Trust","sentDate":"2026-11-03"},
 "professional-complaints":{"complainantName":"Fictional Person","professionalName":"Fictional Professional"},
 "ombudsman-outcomes":{},
 "eviction-notice-validator":{"tenantName":"Fictional Tenant","propertyAddress":"1 Fictional Street","landlordName":"Fictional Landlord","noticeServedDate":"2026-11-03","noticeDate":"2026-11-03","possessionDate":"2027-03-20"},
 "employment-tribunal":{"claimantName":"Fictional Person","employerName":"Fictional Employer"},
 "accessible-formats-request":{"requestorName":"Fictional Person","requestorAddress":"1 Fictional Street","organisationName":"Fictional Council","documents":"Synthetic document"}
}
FORMS={"foi-tracker":"request-form","accessible-formats-request":"request-form","batch-foi":"batch-form","deadline-cascade":"cascade-form","uc-sanctions":"challenge-form","benefits-appeals":"appeal-form","immigration-complaints":"complaint-form","nhs-complaints-tracker":"complaint-form","professional-complaints":"complaint-form","ombudsman-outcomes":"lookup-form","eviction-notice-validator":"validation-form","employment-tribunal":"claim-form"}

def audit(page, axe):
    structural=page.evaluate("""() => {
      const visible=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
      const unnamed=[...document.querySelectorAll('input:not([type=hidden]),select,textarea,button')].filter(e=>visible(e)&&!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!e.getAttribute('title')&&!(e.tagName==='BUTTON'&&e.textContent.trim())).map(e=>e.id||e.outerHTML.slice(0,100));
      const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);
      return {lang:document.documentElement.lang, main:document.querySelectorAll('main').length, h1:document.querySelectorAll('h1').length, unnamed, duplicateIds:ids.filter((v,i)=>ids.indexOf(v)!==i)};
    }""")
    if axe:
        page.evaluate(axe.read_text())
        structural["axe"]=page.evaluate("""async()=>{const r=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}""")
    return structural

def first_choice(page,selector):
    loc=page.locator(selector); values=loc.locator("option").evaluate_all("(opts)=>opts.filter(o=>o.value&&!o.disabled).map(o=>o.value)")
    assert values, f"no options for {selector}"
    loc.select_option(values[0]); return values[0]

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--release",type=Path,required=True); ap.add_argument("--report",type=Path,required=True)
    ap.add_argument("--chromium",default=os.environ.get("CHROMIUM",shutil.which("chromium")))
    ap.add_argument("--axe",type=Path)
    a=ap.parse_args()
    entries=json.loads((a.release/"manifest.json").read_text())["entries"]
    report={"browser":"","axe":bool(a.axe),"apps":[],"network_attempts":[],"external_links":[],"errors":[]}
    allowed={f"http://127.0.0.1:{r['port']}" for r in entries}
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=a.chromium,headless=True,args=["--no-sandbox"] if os.geteuid()==0 else [])
        report["browser"]=b.version
        context=b.new_context(viewport={"width":1280,"height":900},accept_downloads=True,color_scheme="light",reduced_motion="reduce")
        def safe_route(route):
            u=urlsplit(route.request.url)
            if f"{u.scheme}://{u.netloc}" not in allowed:
                report["network_attempts"].append(route.request.url); route.abort()
            else: route.continue_()
        context.route("**/*",safe_route)
        page=context.new_page()
        page.set_default_timeout(8000)
        errors=[]; bad_responses=[]; failed=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
        page.on("response",lambda r:bad_responses.append(f"{r.status} {r.url}") if r.status>=400 else None)
        page.on("requestfailed",lambda r:failed.append(f"{r.failure} {r.url}"))
        page.on("dialog",lambda d:d.accept())
        sentinel="__private_suite_origin_probe"
        for e in entries:
            app=e["id"]
            r={"id":app}; report["apps"].append(r)
            errors.clear(); bad_responses.clear(); failed.clear()
            try:
                page.set_viewport_size({"width":1280,"height":900})
                if app=="launcher":
                    page.goto(ROOT,wait_until="networkidle")
                else:
                    page.goto(ROOT,wait_until="networkidle")
                    page.locator(f'a[href="http://127.0.0.1:{e["port"]}/"]').click()
                    page.wait_for_load_state("networkidle")
                assert page.url==f"http://127.0.0.1:{e['port']}/",page.url
                assert page.locator("h1").count()==1
                assert page.locator("main").count()==1
                assert page.evaluate("(k)=>localStorage.getItem(k)",sentinel) is None,"origin collision"
                page.evaluate("(k)=>localStorage.setItem(k,location.origin)",sentinel)
                # Validate in-document anchor and local asset/navigation URLs from the rendered DOM.
                links=page.locator("a[href]").evaluate_all("(els)=>els.map(e=>({raw:e.getAttribute('href'),url:e.href}))")
                broken=[]
                for link in links:
                    u=urlsplit(link["url"]); origin=f"{u.scheme}://{u.netloc}"
                    if origin not in allowed:
                        if u.scheme in ("http","https"): report["external_links"].append(link["url"])
                        continue
                    if u.fragment:
                        if not page.evaluate("(id)=>!!document.getElementById(id)",u.fragment): broken.append(link["raw"])
                    elif u.path!="/":
                        res=context.request.get(link["url"])
                        if not res.ok: broken.append(link["raw"])
                r["broken_links"]=broken
                # Keyboard skip links and launcher nav (one tab from fresh document).
                page.keyboard.press("Tab")
                r["first_focus"]=page.evaluate("document.activeElement.tagName + ':' + document.activeElement.textContent.trim().slice(0,100)")
                r["desktop_a11y"]=audit(page,a.axe)
                if app!="launcher":
                    form=page.locator("#"+FORMS[app])
                    for k,v in FIXTURES[app].items(): page.locator("#"+k).fill(v)
                    if app=="batch-foi": page.locator("#addAuthority").click()
                    if app=="ombudsman-outcomes":
                        first_choice(page,"#ombudsman"); first_choice(page,"#issueType")
                    if app=="nhs-complaints-tracker": page.locator("#stage").select_option("formal")
                    if app=="professional-complaints":
                        page.locator("#regulator").select_option("SRA"); page.locator("#complaintType").select_option("conduct")
                    if app=="deadline-cascade": first_choice(page,"#template")
                    # All required visible controls must be valid before click.
                    invalid=form.evaluate("(f)=>[...f.elements].filter(e=>e.willValidate&&!e.validity.valid).map(e=>e.id)")
                    assert not invalid, f"invalid fixture: {invalid}"
                    form.locator('button[type="submit"]').click()
                    key=f"open-access-uk:{app}:{e['storage']}"
                    page.wait_for_function("(k)=>!!localStorage.getItem(k)",arg=key,timeout=5000)
                    value=page.evaluate("(k)=>localStorage.getItem(k)",key)
                    assert json.loads(value),"empty stored record"
                    if app=="nhs-complaints-tracker": assert '"stage":"formal"' in value.replace(" ",""),value[:200]
                    if app=="professional-complaints": assert '"regulator":"SRA"' in value.replace(" ",""),value[:200]
                    if app=="deadline-cascade": assert re.search(r'"deadline"\s*:\s*"\d{4}-\d{2}-\d{2}"',value),value[:200]
                    if app=="batch-foi": assert "Fictional Council" in value
                    if app=="ombudsman-outcomes": assert "Routing only" in page.locator("#results-content").inner_text()
                    page.reload(wait_until="networkidle")
                    assert page.evaluate("(k)=>localStorage.getItem(k)",key)==value
                    r["record_roundtrip"]="passed"
                    # JSON export is an actual download, except when button is hidden.
                    exp=page.locator("#exportJson")
                    if exp.count() and exp.is_visible():
                        with page.expect_download(timeout=5000) as download: exp.click()
                        p=download.value.path()
                        assert p and json.loads(Path(p).read_text()),"empty or invalid export"
                        r["json_export"]="passed"
                    if app=="deadline-cascade":
                        with page.expect_download(timeout=5000) as download:page.locator("#exportIcs").click()
                        ics=Path(download.value.path()).read_text()
                        assert ics.count("BEGIN:VCALENDAR")==ics.count("END:VCALENDAR")==1 and "BEGIN:VEVENT" in ics
                        r["ics_export"]="passed"
                    r["light_record_a11y"]=audit(page,a.axe)
                    # Theme toggle proves app JS runs and persists independently.
                    toggle=page.locator("#theme-toggle")
                    before=page.evaluate("document.documentElement.getAttribute('data-theme')")
                    toggle.click()
                    after=page.evaluate("document.documentElement.getAttribute('data-theme')")
                    assert before!=after
                    r["dark_a11y"]=audit(page,a.axe)
                    page.set_viewport_size({"width":390,"height":844})
                    page.wait_for_timeout(100)
                    r["mobile_overflow"]=page.evaluate("document.documentElement.scrollWidth > innerWidth+1")
                    r["mobile_a11y"]=audit(page,None)
                    brand=page.locator("a.brand")
                    brand.click(); page.wait_for_load_state("networkidle")
                    assert page.url==ROOT,"return link broken"
                else:
                    assert page.locator(".tools article").count()==12
                    page.set_viewport_size({"width":390,"height":844}); page.wait_for_timeout(100)
                    r["mobile_overflow"]=page.evaluate("document.documentElement.scrollWidth > innerWidth+1")
                r["functional"]="passed"
            except Exception as ex:
                r["functional"]="FAILED"; r["exception"]=str(ex)
            r["browser_errors"]=errors[:]; r["bad_responses"]=bad_responses[:]; r["failed_requests"]=failed[:]
            print("Checked",app,r["functional"],r.get("exception",""),flush=True)
        # Check every origin sees solely its own probe and not another app's record.
        for e in entries:
            page.goto(f"http://127.0.0.1:{e['port']}/",wait_until="domcontentloaded")
            found=page.evaluate("Object.keys(localStorage)")
            own=e["id"]
            recordkeys=[k for k in found if k.startswith("open-access-uk:") and k!="open-access-uk:theme"]
            if any(not k.startswith(f"open-access-uk:{own}:") for k in recordkeys):
                report["errors"].append(f"foreign storage key on {own}: {recordkeys}")
            if page.evaluate("(k)=>localStorage.getItem(k)",sentinel)!=f"http://127.0.0.1:{e['port']}":
                report["errors"].append(f"origin probe missing on {own}")
        context.close(); b.close()
    report["external_links"]=sorted(set(report["external_links"]))
    a.report.write_text(json.dumps(report,indent=2)+"\n")
    for r in report["apps"]:
        print(r["id"],r["functional"],r.get("exception",""),"browser errors=",r["browser_errors"],"broken=",r.get("broken_links"),"mobile overflow=",r.get("mobile_overflow"))
    bad=[r for r in report["apps"] if r["functional"]!="passed" or r["browser_errors"] or r["bad_responses"] or r["failed_requests"] or r.get("broken_links") or r.get("mobile_overflow") or not r.get("first_focus","").startswith("A:Skip")]
    a11y_bad=[r["id"] for r in report["apps"] if any(v.get("unnamed") or v.get("duplicateIds") or v.get("axe") or not v.get("lang") or v.get("main")!=1 or v.get("h1")!=1 for k,v in r.items() if k.endswith("_a11y"))]
    for r in report["apps"]:
        if r["id"] in a11y_bad:
            print("Accessibility details:",r["id"],json.dumps({k:v for k,v in r.items() if k.endswith("_a11y")}),flush=True)
    print("Accessibility gate:",a11y_bad)
    print("Functional/links/errors gate:",len(bad),"failures; origin failures:",report["errors"],"network attempts:",report["network_attempts"])
    return bool(bad or a11y_bad or report["errors"] or report["network_attempts"])

if __name__=="__main__": sys.exit(main())
