#!/usr/bin/env python3
"""Offline installer for Open Access UK. No package installation or public networking."""
import argparse, base64, hashlib, io, json, os, re, shlex, socket, subprocess, sys, tempfile, time, urllib.request, zipfile
from pathlib import Path

PAYLOAD_B64 = "__PAYLOAD__"
PAYLOAD_SHA256 = "__SHA256__"
PORTS = range(18740,18753)
UNIT_NAME="open-access-uk-private.service"
UNIT="""# Managed by the Open Access UK private suite installer
[Unit]
Description=Open Access UK private static suite
After=network.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 "%h/.local/share/open-access-uk-private/current/serve.py"
Restart=on-failure
RestartSec=2
NoNewPrivileges=true
PrivateTmp=true
UMask=0077

[Install]
WantedBy=default.target
"""

def payload():
    data=base64.b64decode(PAYLOAD_B64,validate=True)
    if hashlib.sha256(data).hexdigest()!=PAYLOAD_SHA256: raise RuntimeError("embedded distribution hash mismatch")
    return data

def extract(path):
    if path.exists() or path.is_symlink(): raise RuntimeError("destination already exists")
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        stage=Path(tmp)/"release"; stage.mkdir(mode=0o700)
        with zipfile.ZipFile(io.BytesIO(payload())) as z:
            seen=set()
            for i in z.infolist():
                p=Path(i.filename)
                if p.is_absolute() or ".." in p.parts or "\\" in i.filename or i.filename in seen or i.is_dir() or (i.external_attr>>16)&0o170000 not in (0,0o100000):
                    raise RuntimeError(f"unsafe archive member: {i.filename}")
                seen.add(i.filename)
                dest=stage/p; dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(z.read(i)); dest.chmod(0o600)
        subprocess.run([sys.executable,str(stage/"serve.py"),"--check"],check=True)
        stage.rename(path)
    print(f"Prepared {path}")

def verify_existing_release(release):
    # Never execute a previously installed script until its bytes are authenticated.
    if release.is_symlink() or not release.is_dir():
        raise RuntimeError("existing release is not a regular directory")
    with zipfile.ZipFile(io.BytesIO(payload())) as z:
        expected=set(z.namelist())
        actual=set()
        for p in release.rglob("*"):
            if p.is_symlink() or not (p.is_file() or p.is_dir()):
                raise RuntimeError("unexpected file type in existing release")
            if p.is_file(): actual.add(p.relative_to(release).as_posix())
        if actual!=expected:
            raise RuntimeError("existing release inventory differs from embedded payload")
        for name in expected:
            if (release/name).read_bytes()!=z.read(name):
                raise RuntimeError("existing release differs from embedded payload")
    subprocess.run([sys.executable,str(release/"serve.py"),"--check"],check=True)

def systemctl(*args,check=True):
    return subprocess.run(["systemctl","--user",*args],check=check)

def free_ports():
    sockets=[]
    try:
        for port in PORTS:
            s=socket.socket(); sockets.append(s)
            s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
            s.bind(("127.0.0.1",port))
    finally:
        for s in sockets:s.close()

def health():
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(20):
        try:
            for p in PORTS:
                with opener.open(f"http://127.0.0.1:{p}/",timeout=1) as response:
                    if response.status!=200 or "frame-ancestors 'none'" not in response.headers.get("Content-Security-Policy",""):
                        raise RuntimeError(f"unhealthy listener: {p}")
            return
        except (OSError,RuntimeError):
            time.sleep(.5)
    raise RuntimeError("loopback health check failed")

def swap(link,target):
    tmp=link.with_name(".current-"+str(os.getpid()))
    try:
        tmp.symlink_to(target); os.replace(tmp,link)
    finally:
        if tmp.is_symlink():tmp.unlink()

def install():
    if sys.platform!="linux" or os.geteuid()==0: raise RuntimeError("run as your ordinary Ubuntu SSH user, not root")
    if not Path("/usr/bin/python3").is_file(): raise RuntimeError("/usr/bin/python3 is required")
    systemctl("show-environment")
    root=Path.home()/".local/share/open-access-uk-private"
    unit=Path.home()/".config/systemd/user"/UNIT_NAME
    if unit.is_symlink() or (unit.exists() and unit.read_text()!=UNIT): raise RuntimeError("existing foreign service unit; refusing to overwrite")
    if root.is_symlink() or (root.exists() and not (root/".managed").is_file()): raise RuntimeError("existing unmanaged install; refusing to overwrite")
    root.mkdir(mode=0o700,parents=True,exist_ok=True)
    (root/".managed").write_text("Open Access UK private suite\n")
    releases=root/"releases"
    if releases.is_symlink(): raise RuntimeError("unexpected releases symlink")
    releases.mkdir(mode=0o700,exist_ok=True)
    link=root/"current"
    previous=link.readlink() if link.is_symlink() else None
    if link.exists() and previous is None: raise RuntimeError("unmanaged current path")
    if previous is not None and (Path(previous).parent!=Path("releases") or not re.fullmatch("[0-9a-f]{20}",Path(previous).name)):
        raise RuntimeError("unexpected current release pointer")
    active=systemctl("is-active","--quiet",UNIT_NAME,check=False).returncode==0
    enabled=systemctl("is-enabled","--quiet",UNIT_NAME,check=False).returncode==0
    if active and not unit.exists(): raise RuntimeError("unexpected existing service")
    if not active: free_ports()
    target=Path("releases")/PAYLOAD_SHA256[:20]
    release=root/target
    if release.exists() or release.is_symlink(): verify_existing_release(release)
    else: extract(release)
    new_unit=not unit.exists()
    unit.parent.mkdir(parents=True,exist_ok=True)
    if new_unit:
        with unit.open("x") as f:f.write(UNIT)
    try:
        swap(link,target)
        systemctl("daemon-reload")
        systemctl("enable",UNIT_NAME)
        systemctl("restart",UNIT_NAME)
        health()
    except BaseException:
        systemctl("stop",UNIT_NAME,check=False)
        if previous is not None: swap(link,previous)
        elif link.is_symlink(): link.unlink()
        if not enabled:systemctl("disable",UNIT_NAME,check=False)
        if new_unit:unit.unlink(missing_ok=True)
        systemctl("daemon-reload",check=False)
        if active and previous is not None:systemctl("start",UNIT_NAME,check=False)
        raise
    print("Private suite installed and all 13 listeners healthy.")
    print("To keep it running after logout, if permitted: sudo loginctl enable-linger \"$USER\"")
    print("No firewall, SSH, Tailscale, domain, or public hosting settings changed.")

def tunnel(host):
    if not re.fullmatch(r"[A-Za-z0-9_.@:-]+",host) or host.startswith("-"):raise ValueError("invalid SSH target")
    cmd=["ssh","-N","-o","ExitOnForwardFailure=yes"]
    for p in PORTS:cmd+=["-L",f"127.0.0.1:{p}:127.0.0.1:{p}"]
    print(shlex.join(cmd+[host]))
    print("Then open http://127.0.0.1:18740/ in your Mac browser.")

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    modes=ap.add_mutually_exclusive_group(required=True)
    modes.add_argument("--install",action="store_true")
    modes.add_argument("--extract",type=Path,help="prepare verified files without installing a service")
    modes.add_argument("--verify",action="store_true",help="verify embedded release in temporary directory")
    modes.add_argument("--tunnel",metavar="USER@VPS",help="print tunnel command; does not connect")
    a=ap.parse_args()
    if a.install:install()
    elif a.extract:extract(a.extract.absolute())
    elif a.verify:
        with tempfile.TemporaryDirectory() as t:extract(Path(t)/"release")
        print("Embedded payload and runtime hashes verified.")
    else:tunnel(a.tunnel)
if __name__=="__main__":
    try:main()
    except (OSError,ValueError,RuntimeError,subprocess.CalledProcessError) as e:
        print(f"ERROR: {e}",file=sys.stderr);sys.exit(1)
