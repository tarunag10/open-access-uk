#!/usr/bin/env bash
# Local-only verification; no deployment, publishing, or SSH.
set -euo pipefail
cd "$(dirname "$0")/../.."
suite=deployment/private-suite
: "${AXE:?Set AXE to the installed axe-core/axe.min.js path}"
test -f "$AXE"
work=$(mktemp -d)
server=
cleanup() {
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi
  rm -rf "$work"
}
trap cleanup EXIT
npm test
npm run evals
npm run validate:repositories
python3 -c 'import json; print("\n".join(r["id"] for r in json.load(open("deployment/private-suite/catalog.json"))))' |
  while IFS= read -r app; do (cd "$app" && npm test); done
python3 "$suite/build.py" --output "$work/release"
python3 "$suite/build.py" --output "$work/repeat"
diff -qr "$work/release" "$work/repeat"
python3 "$suite/package.py" --release "$work/release" --output "$work/artifacts"
python3 "$suite/package.py" --release "$work/repeat" --output "$work/artifacts-repeat"
diff -qr "$work/artifacts" "$work/artifacts-repeat"
python3 "$work/artifacts/open-access-uk-install.py" --verify
python3 "$suite/test_installer.py" "$work/artifacts/open-access-uk-install.py"
python3 "$work/artifacts/open-access-uk-install.py" --extract "$work/extracted"
diff -qr "$work/release" "$work/extracted"
if python3 "$work/artifacts/open-access-uk-install.py" --extract "$work/extracted"; then
  echo "Installer unexpectedly overwrote existing destination" >&2
  exit 1
fi
python3 "$suite/test_runtime.py" --release "$work/release"
python3 "$work/release/serve.py" >"$work/server.log" 2>&1 &
server=$!
for i in {1..50}; do
  if grep -q 'private launcher' "$work/server.log"; then break; fi
  kill -0 "$server"
  sleep 0.2
done
grep -q 'private launcher' "$work/server.log"
python3 "$suite/smoke.py" --release "$work/release" --report "$work/smoke.json" --axe "$AXE"
python3 "$suite/tests/nhs_browser.py"
python3 "$suite/link_check.py" --release "$work/release" --browser-report "$work/smoke.json" --report "$work/links.json"
echo "Private suite verification passed (no deployment)."
