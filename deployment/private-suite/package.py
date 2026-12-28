#!/usr/bin/env python3
"""Generate reproducible release ZIP and a self-contained offline installer."""
import argparse,base64,hashlib,zipfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument("--release",type=Path,required=True);ap.add_argument("--output",type=Path,required=True)
a=ap.parse_args(); a.output.mkdir(parents=True,exist_ok=True)
out=a.output/"open-access-uk-runtime.zip"
with zipfile.ZipFile(out,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for p in sorted(a.release.rglob("*")):
        if p.is_file():
            i=zipfile.ZipInfo(p.relative_to(a.release).as_posix(),date_time=(1980,1,1,0,0,0)); i.external_attr=0o100600<<16; i.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(i,p.read_bytes(),compresslevel=9)
raw=out.read_bytes()
s=(HERE/"installer_template.py").read_text().replace("__PAYLOAD__",base64.b64encode(raw).decode()).replace("__SHA256__",hashlib.sha256(raw).hexdigest())
(a.output/"open-access-uk-install.py").write_text(s)
(a.output/"open-access-uk-install.py").chmod(0o700)
