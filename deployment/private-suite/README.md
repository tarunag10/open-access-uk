# Open Access UK private static distribution

This is an additive, locally reviewed deployment implementation for the 12 source-only links in PR #18. Source revision: `8fbba901f08db85b3e495943a1027beaab738eb5` (PR #15). Compared against the original PR #18 source revision `08b2c85eb64b1e99b295ec6fec91588eb6edb22d`, the only private-suite input change is the reviewed formatting-only closing `</pre>` tag in `uc-sanctions/index.html`; its complete HTML parser event stream is unchanged. The additional formatting-only `maintainer-helper` change is outside the private-suite source paths. The full source commit pin and clean-input guard remain mandatory. The private build applies reviewed repairs at distribution time without changing the public app directories. No deployment, DNS, public listeners, VPS or Tailscale changes are performed by this code.

## Run on your Mac first (no service, no network installation)

Download `open-access-uk-install.py` from the deliverables, then:

```sh
python3 ~/Downloads/open-access-uk-install.py --verify
python3 ~/Downloads/open-access-uk-install.py --extract "$HOME/open-access-uk-preview"
python3 "$HOME/open-access-uk-preview/serve.py"
```

Open **http://127.0.0.1:18740/**. To stop: Ctrl+C. The preview and the eventual SSH tunnel have the same browser origins. Use a separate browser profile for fictional preview data, and stop the preview before creating the SSH tunnel. Do not use client or real personal data in this review release.

## Install privately on the Ubuntu VPS (only when you choose to)

Transfer the one self-contained Python file, replacing `YOUR_USER@YOUR_VPS` with the SSH target already used for the server. The installer has no download dependencies, no Node/npm requirement, no root installation, and does not modify firewall, SSH, Cockpit, Tailscale, Nginx, DNS or Vercel.

```sh
scp ~/Downloads/open-access-uk-install.py YOUR_USER@YOUR_VPS:~/
ssh YOUR_USER@YOUR_VPS
python3 ~/open-access-uk-install.py --verify
python3 ~/open-access-uk-install.py --install
systemctl --user status open-access-uk-private.service
```

To keep the user service alive after SSH logout, Ubuntu may require lingering. Only if desired and permitted, run `sudo loginctl enable-linger "$USER"`. This affects that user's systemd session lifetime; it is not done by the installer. If a user systemd bus is unavailable, extract to a dedicated path and run `serve.py` manually until the service setup is reviewed.

On your Mac, ask the script to PRINT (not execute) the forwarding command:

```sh
python3 ~/Downloads/open-access-uk-install.py --tunnel YOUR_USER@YOUR_VPS
```

Run the displayed SSH command. Open http://127.0.0.1:18740/. The single SSH connection forwards all 13 loopback listeners. Use the same local host and ports consistently to retain browser records. Do not use `ssh -g`, a public reverse proxy, or Tailscale Funnel. Do not reuse these origins for unrelated applications. Tailscale can carry the existing SSH connection but is not required; direct Tailscale Serve is intentionally not configured.

## Design and boundaries

- One Python standard-library static service, 13 loopback origins (launcher + 12 apps).
- Each application owns a different HTTP port, hence separate browser Web Storage. All existing case keys are retained; theme is isolated too. There is no API, analytics, service worker, database or server-side case storage.
- Ports are stable: see catalog and manifest. One shared path-based origin would not enforce Web Storage separation. Cookies are not port-isolated; no app here uses cookies. The boundary is browser origin isolation, not protection against local malware, compromised browser profiles/extensions, privileged VPS users, or exporting/importing files.
- Loopback only, strict Host header, no cross-origin access headers, no directory listing, allowlisted files only, no writes over HTTP, no query URLs, CSP denies network connections and native form submissions, denies frames, no referrer, no caching. Script execution remains internal; inline styles are allowed for existing dynamic UI.
- Each tool retains its original browser-local handling and export/import interface. Existing data on an old Vercel origin, or on a different localhost port, is not automatically read. Migrate only through reviewed explicit exports/imports. LocalStorage is not encrypted at rest by this application and is not a backup.
- Server runs one process and reads bounded static assets into memory. Intended for a single-user private test service via SSH, not an Internet-facing production web server.
- Installer checks archive SHA-256 and per-file SHA-256; it prepares versioned releases under `~/.local/share/open-access-uk-private/releases/`. It activates via atomic symlink, refuses foreign service units/installation paths, checks listeners, restores prior pointer/service state on activation failure. Hashes detect corruption, not upstream signing or malicious replacement of the entire script. Inspect trusted source and hashes before running.
- To stop: `systemctl --user stop open-access-uk-private.service`. To prevent start on login: `systemctl --user disable open-access-uk-private.service`. This never deletes browser data. Releases remain for recovery. Re-running the same installer validates existing bytes and restarts service. Avoid concurrent installers.

## Rebuild from source

Use Python 3.10+ and Node 20/22/24 with npm. This repository's 12 applications have no third-party production dependencies. Clone at the reviewed revision, or use a subsequent commit with identical reviewed source paths. Copy this entire directory to `deployment/private-suite/` at the repo root. The build refuses changed source or registry drift. It stages a temporary copy, runs existing build commands, checks committed bundles, copies only runtime artifacts and hashes, and makes explicit compatibility repairs in the private distribution. The original app directories are not mutated.

```sh
python3 deployment/private-suite/build.py --output /tmp/oa-release
python3 deployment/private-suite/test_runtime.py --release /tmp/oa-release
python3 deployment/private-suite/link_check.py --release /tmp/oa-release --report /tmp/links.json
python3 deployment/private-suite/package.py --release /tmp/oa-release --output /tmp/oa-artifacts
```

Verify reproducibility by building into a second fresh directory and running `diff -qr`. The package ZIP fixes metadata to a constant timestamp.

## Automated verification

The private-suite GitHub Actions workflow runs the same local verification script, with read-only repository permissions and no deployment step. Run locally with `AXE=/absolute/path/to/axe.min.js CHROMIUM=/path/to/chromium bash deployment/private-suite/verify.sh`. Omit CHROMIUM to use Playwright Chromium where no system Chromium is installed. The build deliberately fails if pinned application sources or registry drift: review and repin rather than bypass the guard. Generated ZIP and standalone installer are reproducible outputs, not checked-in binaries.

## Browser checks

Install Playwright in a development environment (not the VPS runtime), and ensure Chromium is available. For axe use the repository's npm lockfile or download the exact axe-core package separately. Test dependencies used here: Python Playwright 1.62.0 runtime, Chromium 143.0.7499.0 (npm package @sparticuz/chromium 143.0.4), axe-core 4.11.4. The direct Chromium CDN was unavailable; another actual Chromium executable was used rather than a simulated DOM.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
npm ci
python3 /tmp/oa-release/serve.py
# in a second terminal (use executable path if Chromium is not on PATH)
python3 deployment/private-suite/smoke.py --release /tmp/oa-release --report /tmp/smoke.json --chromium /path/to/chromium --axe node_modules/axe-core/axe.min.js
python3 deployment/private-suite/link_check.py --release /tmp/oa-release --browser-report /tmp/smoke.json --report /tmp/links.json --external
```

The test creates new disposable browser storage, uses fictional records, checks all 12 record round trips, launcher returns, theme, JSON exports where offered, Deadline ICS, browser errors, no unsolicited external requests, keyboard first focus, labels / duplicate IDs / landmarks, mobile overflow and automated WCAG 2.x A/AA scans. External HEAD checks only test network reachability, not legal content or every dynamically constructed URL. HTTP 202, 403, timeouts and challenge pages remain unverified. Do not treat a passing scan as full WCAG conformance: manual keyboard flows, zoom, screen reader, input error recovery, mobile Safari, Firefox, real export/import migration, further negative and injection testing remain outstanding.

## Deployment-only repairs

- Restored accidental historical `__app_` renaming in the seven affected app-logic sections; this fixes selectors, DOM properties, CSS classes, data keys and displayed text. The repaired JS is syntax checked. The shared logic itself was not edited.
- Deadline Cascade now passes the steps array to render/progress, handles malformed imported lists, and generates one valid calendar envelope using the shared exporter.
- Professional Complaints now builds category options using the actual shared category function. NHS stage and professional regulator remain original persisted keys.
- Ombudsman tool uses real service IDs and a routing-only choice; unsourced statistics, compensation estimates and timescales are withheld from the results and export. Old marketing text is corrected. The tool is not an outcomes database until its factual corpus is independently validated.
- Corrected two launcher links per tool, standalone FOI GitHub link, and stale NHS and GOV.UK sources; updated ICO FOI link. Fixed FOI feature-chip contrast and Batch FOI group ARIA.
- All tools show private-demo status; NHS and cascade response dates are illustrative, not statutory universal NHS response deadlines.

## Legal readiness

Every tool is a private technical demonstration pending legal/source and broader security/technical validation, not a production legal service. High-risk tools: FOI tracker, UC sanctions, benefits appeals, immigration complaints, NHS complaints, professional complaints, eviction validator and employment tribunal. Medium-risk: batch FOI, deadline cascade, accessible formats, ombudsman routing. The NHS official complaint guidance says no fixed response timeframe, making the existing 25-working-day model especially important to review. The eviction validator must also remain subject to current jurisdiction, transitional-rule and prescribed-form review.

## VPS versus Vercel

The VPS is the recommended private development target: one distribution, one service, one tunnel, no separate Vercel projects or new domains, no server processing of case data. Costs are marginal on the already provisioned VPS, subject to available capacity; administration, health monitoring, updates and backup hygiene remain yours. Public availability, DDoS resilience, managed TLS and automatic deployment are not provided by this private architecture.

Vercel supports selecting each monorepo's project root and separate build/output settings. Twelve projects would require twelve configurations and deployments, and separate project URLs give browser origin separation. A single Vercel project with path rewrites would not give port/domain origin separation. If later deploying, generate distinct projects with stable dedicated subdomains, explicit output folders and deployment access controls; inspect current plan limits, security headers, root access and policies. Do not change existing Vercel configurations or publish this private release.

Official references:

- https://github.com/tarunag10/open-access-uk/pull/18
- https://github.com/tarunag10/open-access-uk/blob/08b2c85eb64b1e99b295ec6fec91588eb6edb22d/data/repositories.yml
- https://vercel.com/docs/monorepos
- https://vercel.com/docs/monorepos/monorepo-faq
- https://vercel.com/docs/builds/configure-a-build
- https://www.england.nhs.uk/contact-us/feedback-and-complaints/complaint/
- https://www.gov.uk/private-renting-evictions/rules-your-landlord-must-follow
- https://ico.org.uk/for-organisations/foi
