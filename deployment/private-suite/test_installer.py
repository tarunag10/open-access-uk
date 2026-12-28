#!/usr/bin/env python3
"""Verify repeated-install integrity checks without systemd or VPS access."""
import importlib.util, shutil, sys, tempfile
from pathlib import Path
from unittest.mock import patch

def main():
    installer=Path(sys.argv[1]).resolve()
    spec=importlib.util.spec_from_file_location("installer",installer)
    mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    with tempfile.TemporaryDirectory() as d:
        release=Path(d)/"release"
        mod.extract(release)
        mod.verify_existing_release(release)
        for mutation in ("changed script","unexpected file","symlink"):
            with tempfile.TemporaryDirectory() as m:
                bad=Path(m)/"release"; shutil.copytree(release,bad)
                if mutation=="changed script": (bad/"serve.py").write_text("raise SystemExit('executed untrusted code')")
                elif mutation=="unexpected file": (bad/"extra").write_text("unexpected")
                else:
                    (bad/"serve.py").unlink()
                    (bad/"serve.py").symlink_to(release/"serve.py")
                with patch.object(mod.subprocess,"run") as execute:
                    try: mod.verify_existing_release(bad)
                    except RuntimeError: pass
                    else: raise AssertionError("accepted "+mutation)
                    execute.assert_not_called()
    print("Existing release verified; all three tampering cases rejected before execution")

if __name__=="__main__": main()
