#!/usr/bin/env python3
"""Build a private, isolated-origin distribution from a checked-out repository."""
import argparse, hashlib, html, json, os, re, shutil, subprocess, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = 18740
HOST = "127.0.0.1"
PIN = "b1c6756cd088e11e206bb1af1a059585f6cba1aa"

def run(args, cwd):
    subprocess.run(args, cwd=cwd, check=True)

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def url(port):
    return f"http://{HOST}:{port}/"

def replace_once(text, old, new):
    if text.count(old)!=1: raise ValueError("unexpected reviewed repair input: "+old[:80])
    return text.replace(old,new,1)

def repair_browser(tool, text):
    if tool=="deadline-cascade":
        old="""function renderCascadeCard(cascade, today) {
  const progress = calculateCascadeProgress(cascade, today);
  const status = getOverallStatus(cascade, today);
  const daysLeft = (() => {
    const last = cascade[cascade.length - 1];"""
        new="""function renderCascadeCard(cascade, today) {
  const steps = cascade.cascade;
  const progress = calculateCascadeProgress(steps, today);
  const status = getOverallStatus(steps, today);
  const daysLeft = (() => {
    const last = steps[steps.length - 1];"""
        text=replace_once(text,old,new)
        text=replace_once(text,'role="progressbar" aria-valuenow="${progress}"','role="progressbar" aria-label="Cascade progress" aria-valuenow="${progress}"')
        # Use the shared exporter exactly once to avoid nested VCALENDAR envelopes.
        start=text.index("    const allEvents = [];")
        end=text.index("    downloadText(ics,",start)
        text=text[:start]+"""    const steps = cascades.flatMap(c => c.cascade);
    const ics = exportCascadeICS(steps);
    if (!ics) { statusEl.textContent = 'No events to export.'; return; }
"""+text[end:]
        # Avoid crashing on malformed imported records.
        text=replace_once(text,"if (!Array.isArray(parsed)) throw new Error('not a list');","if (!Array.isArray(parsed) || parsed.some(r => !r || typeof r.id !== 'string' || !Array.isArray(r.cascade) || r.cascade.some(s => !s || typeof s.deadline !== 'string' || typeof s.name !== 'string'))) throw new Error('invalid cascade list');")
    elif tool=="professional-complaints":
        text=replace_once(text,'''    categorySelect.innerHTML =
      '<option value="">Select category</option>' +
      renderComplaintCategories(regulatorSelect.value);''','''    categorySelect.replaceChildren(new Option('Select category', ''),
      ...getComplaintCategories(regulatorSelect.value).map(category => new Option(category, category)));''')
    elif tool=="ombudsman-outcomes":
        text=replace_once(text,'''  for (const id of ids) {
    const details = getOmbudsmanDetails(id);
    if (!details) continue;
    const opt = document.createElement('option');
    opt.value = id;''','''  for (const details of ids) {
    const opt = document.createElement('option');
    opt.value = details.id;''')
        start=text.index("function getAvailableIssueTypes("); end=text.index("\nfunction formatCurrency(",start)
        text=text[:start]+"""function getAvailableIssueTypes(ombudsmanId) {
  return getOmbudsmanDetails(ombudsmanId) ? [{value: 'complaint-handling', label: 'Complaint handling (routing only)'}] : [];
}
"""+text[end:]
        start=text.index("function renderOutcomeResults("); end=text.index("\nfunction escapeHtml(",start)
        text=text[:start]+"""function renderOutcomeResults(ombudsmanId, issueType) {
  const details = getOmbudsmanDetails(ombudsmanId);
  if (!details) return '';
  return '<p role="note">Routing only. Outcome statistics, compensation estimates and decision timescales are withheld pending source validation.</p>' +
    '<h4>About ' + escapeHtml(details.name) + '</h4><p>Sectors: ' + escapeHtml(details.sectors.join(', ')) +
    '</p><p><a href="' + escapeHtml(details.website) + '" rel="noopener noreferrer">Visit official website</a></p>';
}
"""+text[end:]
        start=text.index("  const results = lookups.map("); end=text.index("  const blob =",start)
        text=text[:start]+"""  const results = lookups.map(l => ({...l, ombudsmanDetails: getOmbudsmanDetails(l.ombudsmanId), validationStatus: 'routing-only; outcomes withheld'}));
"""+text[end:]
    return text

def build(source, dest):
    catalog = json.loads((HERE / "catalog.json").read_text())
    registry = (source / "data/repositories.yml").read_text()
    actual = set(re.findall(r"(?m)^  demo: https://github\.com/tarunag10/open-access-uk/tree/main/([^\s]+)$", registry))
    if actual != {row["id"] for row in catalog}:
        raise ValueError(f"registry drift: {actual ^ {row['id'] for row in catalog}}")
    revision = PIN
    # Permit a later commit containing only deployment files, but not changed source inputs.
    paths=["shared","scripts","data",*[r["id"] for r in catalog]]
    run(["git","cat-file","-e",PIN+"^{commit}"],source)
    if subprocess.run(["git","diff","--quiet",PIN,"--",*paths],cwd=source).returncode:
        raise ValueError("source differs from reviewed revision; review and repin first")
    changed=subprocess.check_output(["git","status","--porcelain","--untracked-files=all","--",*paths],cwd=source,text=True)
    if changed.strip():
        raise ValueError("source inputs must match the reviewed commit; clean tracked and untracked inputs first")
    if dest.exists():
        raise ValueError("output already exists; use a fresh directory")
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        stage = Path(tmp)/"release"; stage.mkdir()
        work = Path(tmp)/"source"; work.mkdir()
        shutil.copytree(source/"shared",work/"shared")
        shutil.copytree(source/"scripts",work/"scripts")
        entries = [{"id":"launcher","name":"Open Access UK","port":BASE}]
        for i,row in enumerate(catalog,1):
            tool = row["id"]
            shutil.copytree(source/tool,work/tool,ignore=shutil.ignore_patterns("node_modules",".git","dist"))
            pkg = json.loads((work/tool/"package.json").read_text())
            expected = "node scripts/build-static.mjs && node scripts/check-static.mjs" if row.get("build")=="foi" else "echo 'Static site — no build step required'"
            if pkg["scripts"]["build"] != expected:
                raise ValueError(f"unexpected build command: {tool}")
            if row.get("build")!="foi":
                run(["node","scripts/bundle-tool.mjs",tool,"--check"],work)
            run(["npm","run","build"],work/tool)
            out = stage/tool
            (out/"src").mkdir(parents=True)
            for rel in ["index.html","styles.css","src/app.js","LICENSE"]:
                shutil.copyfile(work/tool/rel,out/rel)
            script=out/"src/app.js"
            if row.get("repair"):
                raw=script.read_text()
                prefix,marker,logic=raw.partition("// ===== App logic =====")
                if not marker or "__app_" not in logic or "__app_" in prefix:
                    raise ValueError(f"repair precondition failed for {tool}")
                # Historical flat bundling renamed JS identifiers inside strings, selectors,
                # object keys and attributes. Current wrapped modules no longer need the prefix.
                script.write_text(repair_browser(tool,prefix+marker+logic.replace("__app_","")))
            subprocess.run(["node","--input-type=module","--check"], input=script.read_bytes(),cwd=out,check=True)
            page=out/"index.html"; content=page.read_text()
            content,n=re.subn(r'href="index\.html"(?=>Open Access UK)',f'href="{url(BASE)}"',content)
            if n!=2: raise ValueError(f"expected two launcher links in {tool}, got {n}")
            content=content.replace(f"https://github.com/tarunag10/{tool}",f"https://github.com/tarunag10/open-access-uk/tree/{revision}/{tool}")
            notice='<aside class="oa-private" aria-label="Demonstration status"><strong>Private demonstration.</strong> Use fictional data only. Legal guidance, calculated dates and generated documents require independent validation before use.</aside>'
            content,n=re.subn(r"(<main\b[^>]*>)",lambda m:m.group(1)+"\n"+notice,content,count=1)
            if n!=1: raise ValueError("missing main")
            if tool in ("nhs-complaints-tracker","deadline-cascade"):
                content=content.replace("Legal guidance, calculated dates and generated documents require independent validation before use.","Legal guidance, calculated dates and generated documents require independent validation before use. Formal NHS response targets must be confirmed for each complaint; there is no general fixed response period.")
            for dead,current in {
                'https://www.gov.uk/eviction':'https://www.gov.uk/private-renting-evictions/rules-your-landlord-must-follow',
                'https://www.nhs.uk/using-the-nhs/about-the-nhs/how-to-make-a-complaint/':'https://www.england.nhs.uk/contact-us/feedback-and-complaints/complaint/',
                'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/foi/':'https://ico.org.uk/for-organisations/foi'
            }.items():
                content=content.replace('href="'+dead+'"','href="'+current+'"')
            content=content.replace("</head>",'  <link rel="stylesheet" href="private.css" />\n  </head>')
            if tool=="batch-foi":
                content=replace_once(content,'id="authority-list" class="authority-list" aria-label=', 'id="authority-list" class="authority-list" role="group" aria-label=')
            if tool=="ombudsman-outcomes":
                content=content.replace('Look up ombudsman outcomes','Look up ombudsman services').replace('Look up outcomes','Look up service').replace('Outcomes · Compensation · Timescales','Routing · Official websites').replace('Browse anonymized decision data from UK ombudsman services','Outcome data withheld pending source validation')
                content=content.replace('Ombudsman Outcomes Database</h1>','Ombudsman Outcomes Database (routing only)</h1>')
                content=replace_once(content, 'See anonymized outcome data from UK ombudsmen. Look up compensation ranges, decision\n            timescales, and typical outcomes across 11 different ombudsman services. Everything runs\n            in your browser.', 'Find UK ombudsman services and their official websites. Outcome data, compensation ranges and timescales are withheld pending source validation. Lookups stay in your browser.')
            page.write_text(content)
            # The shared light accent on accent-soft is only 4.29:1. Darken the
            # foreground for light mode, including before JS chooses an explicit theme.
            contrast = ":root,[data-theme='light']{--accent:#a43509}\n@media(prefers-color-scheme:dark){:root:not([data-theme]){--accent:#e8997a}}\n[data-theme='dark']{--accent:#e8997a}\n"
            # Theme switching changes text instantly; do not animate its background
            # through low-contrast intermediate colours. Keep non-colour feedback.
            motion = ".button,button{transition:transform 160ms ease,box-shadow 160ms ease}\n@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}\n"
            (out/"private.css").write_text(contrast+motion+(".gtm-strip span{background:#28534a;color:#fff}\n" if tool=="foi-tracker" else "")+".oa-private{max-width:72rem;margin:1rem auto;padding:1rem;border:2px solid currentColor;border-radius:0.5rem;font-size:1rem;overflow-wrap:anywhere}\n")
            entries.append({**row,"port":BASE+i,"status":"routing only; outcomes withheld" if tool=="ombudsman-outcomes" else "private demonstration; legal validation pending"})
        launcher=stage/"launcher"; launcher.mkdir()
        cards="".join(f'<li><article><p class="category">{html.escape(r["category"])}</p><h2><a href="{url(r["port"])}">{html.escape(r["name"])}</a></h2><p>{html.escape(r["status"])} · {"High" if r["risk"]=="high" else "Medium"} legal/technical risk</p><a class="source" href="https://github.com/tarunag10/open-access-uk/tree/{revision}/{r["id"]}">Source: {html.escape(r["name"])}</a></article></li>' for r in entries[1:])
        (launcher/"index.html").write_text(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Open Access UK | Private tools</title><link rel="stylesheet" href="styles.css"></head>
<body><a class="skip" href="#tools">Skip to tools</a><header><div class="wrap"><span class="brand">Open Access UK</span><p>Private tools workspace</p></div></header>
<main class="wrap" id="tools"><h1>Public service tools</h1><p class="intro">Open any of the 12 applications. Each keeps its own browser-local records, separate from the other tools.</p>
<aside aria-label="Validation status"><strong>Review environment.</strong> Use fictional data only. Working browser demonstrations are not legally validated services. Check current official sources before relying on any date, letter, or recommendation.</aside>
<ul class="tools" aria-label="Applications">{cards}</ul></main><footer class="wrap">Source revision <code>{revision[:12]}</code> · <a href="https://github.com/tarunag10/open-access-uk">Repository</a></footer></body></html>''')
        (launcher/"styles.css").write_text('''*{box-sizing:border-box}body{margin:0;background:#f6f7f4;color:#182a28;font:1.1rem/1.55 system-ui,sans-serif}header{background:#153b36;color:white;padding:1.6rem 0}header p{margin:.2rem 0 0}.wrap{max-width:76rem;margin:auto;padding:0 1.5rem}.brand{font-size:1.55rem;font-weight:750}main{padding-top:2.2rem!important}h1{font-size:clamp(2rem,5vw,3.25rem);line-height:1.15;margin:0 0 1rem}.intro{max-width:54rem}aside{background:#fff4d5;border-left:5px solid #785516;padding:1rem 1.2rem;margin:1.5rem 0}.tools{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr));gap:1rem}.tools article{height:100%;background:white;border:1px solid #c5d2ca;border-radius:.6rem;padding:1.2rem}.category{font-size:.95rem;font-weight:650;color:#37574f;margin:0}h2{font-size:1.35rem;line-height:1.25;margin:.5rem 0}a{color:#065d54;text-decoration:underline;text-underline-offset:.17em}a:focus-visible{outline:3px solid #8c3b06;outline-offset:4px}.source{font-size:.95rem}.skip{position:absolute;left:1rem;top:-6rem;background:white;padding:.8rem;z-index:1}.skip:focus{top:1rem}footer{padding-top:1.2rem!important;padding-bottom:2rem!important;overflow-wrap:anywhere}@media(prefers-color-scheme:dark){body{background:#172320;color:#f1f5f1}header{background:#0c2b27}.tools article{background:#23372f;border-color:#71867c}.category{color:#c8ddd0}a{color:#a0e8db}aside{background:#392e17;border-color:#f2cd75}.skip{background:#172320}a:focus-visible{outline-color:#ffbe70}}''')
        shutil.copyfile(HERE/"serve.py",stage/"serve.py")
        files={p.relative_to(stage).as_posix():digest(p) for p in sorted(stage.rglob("*")) if p.is_file()}
        (stage/"manifest.json").write_text(json.dumps({"schema":1,"revision":revision,"bind":HOST,"entries":entries,"sha256":files},indent=2,sort_keys=True)+"\n")
        os.rename(stage,dest)

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source",type=Path,default=HERE.parent.parent)
    ap.add_argument("--output",type=Path,required=True)
    a=ap.parse_args()
    build(a.source.resolve(),a.output.resolve())
