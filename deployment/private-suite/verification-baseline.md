# Open Access UK private unified distribution — verification report

> Historical local verification of the original reviewed bundle (not a GitHub Actions result).

- **Review date:** 27 December 2026 (London)
- **Pinned source:** `08b2c85eb64b1e99b295ec6fec91588eb6edb22d` (PR #18 merge).
- **Deployment:** prepared locally only. No VPS connection, remote write, publish, DNS change or live website change.

## Results

| Check                                     | Observed result                                                                                                                                                                                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository root unit tests                | 656/656 passed                                                                                                                                                                                                             |
| Repository deterministic evaluations      | 13/13 passed                                                                                                                                                                                                               |
| Individual tests across 12 affected tools | 294/294 passed                                                                                                                                                                                                             |
| Registry                                  | 24 records validated, exactly 12 source-folder targets                                                                                                                                                                     |
| Each native app build                     | 12/12 succeeded; 11 committed bundles current, FOI native build/check succeeded                                                                                                                                            |
| Repeated build                            | Byte-identical final distribution                                                                                                                                                                                          |
| Runtime integrity                         | 63 file hashes verified                                                                                                                                                                                                    |
| HTTP/asset/security checks                | 193 passed across 13 origins                                                                                                                                                                                               |
| Chromium                                  | 13/13 pages passed; 12/12 synthetic record creation and persistence; 11/11 tested JSON exports; Deadline ICS passed                                                                                                        |
| Browser local storage                     | Per-origin probe and record-key checks passed; no unsolicited outbound HTTP requests                                                                                                                                       |
| Browser console and requests              | 0 errors, failed requests or broken internal links                                                                                                                                                                         |
| Mobile layout                             | No document-wide overflow at 390 CSS px for 13/13 pages                                                                                                                                                                    |
| Accessibility                             | 25 axe-core WCAG 2.x A/AA scans (13 initial + 12 theme-switched states); 0 reported violations. First keyboard focus is skip link on all 13; visible controls labelled, main/h1 present, no duplicate IDs in tested states |
| Static internal links/assets              | 150 checked, 0 broken                                                                                                                                                                                                      |
| External hrefs                            | 64 distinct URLs, 51 HEAD 200, 10 HEAD 202 (not confirmed), 3 HEAD 403 (blocked/unverified), 0 HEAD 404 after fixing two dead destinations                                                                                 |
| Offline installer                         | Embedded and per-file hash verification passed; fresh extraction matches exact release; existing destination refused; generates SSH forwarding command without connecting                                                  |
| Service definition                        | systemd-analyze verify succeeded; live user systemd bus inaccessible, so actual start/enable/rollback on the VPS not exercised                                                                                             |

Chromium version: 143.0.7499.0, axe-core 4.11.4. Python Playwright. Chromium from the npm-distributed @sparticuz/chromium 143.0.4 package because the installed system wrapper had no executable and the normal Playwright CDN was unreachable. Offline npm ci could not populate all dev dependencies; the root and tool tests and source builds used the available Node runtime. Browser checks used a real browser with a separately retrieved exact-version axe package. Full existing eslint/stylelint workflow was not rerun.

## Application build and test matrix

| Tool                                 | Local port | Build                            | Registry risk | Create/reload | JSON download            |
| ------------------------------------ | ---------: | -------------------------------- | ------------- | ------------- | ------------------------ |
| FOI Response Tracker                 |      18741 | Native FOI bundle + static check | high          | Passed        | Passed                   |
| Multi-Authority FOI Batch Tool       |      18742 | Prebundled static, no-op build   | medium        | Passed        | Passed                   |
| Deadline Cascade Visualizer          |      18743 | Prebundled static, no-op build   | medium        | Passed        | Passed                   |
| UC Sanctions Challenge               |      18744 | Prebundled static, no-op build   | high          | Passed        | Passed                   |
| Benefits Appeals Helper              |      18745 | Prebundled static, no-op build   | high          | Passed        | Passed                   |
| Immigration Complaint Tool           |      18746 | Prebundled static, no-op build   | high          | Passed        | Passed                   |
| NHS Complaints Tracker               |      18747 | Prebundled static, no-op build   | high          | Passed        | Passed                   |
| Professional Complaints Router       |      18748 | Prebundled static, no-op build   | high          | Passed        | Passed                   |
| Ombudsman Outcomes Database          |      18749 | Prebundled static, no-op build   | medium        | Passed        | Passed                   |
| Eviction Notice Validator            |      18750 | Prebundled static, no-op build   | high          | Passed        | Not offered / not tested |
| Employment Tribunal Case Builder     |      18751 | Prebundled static, no-op build   | high          | Passed        | Passed                   |
| Accessible Formats Request Generator |      18752 | Prebundled static, no-op build   | medium        | Passed        | Passed                   |

The launcher is at 127.0.0.1:18740. Ombudsman Outcomes Database is intentionally **routing only**; browser flow passes for the reduced service lookup function, not withheld statistics, compensation or time estimates.

## Findings remediated in this distribution

1. PR #18 confirmed the 12 Vercel failure links now point to sources. The new central launcher opens the actual runnable applications and each tool returns to the launcher through its brand and footer.
2. Historical `__app_` identifier renaming affected Batch FOI, Deadline Cascade, UC sanctions, immigration complaints, NHS complaints, professional complaints and ombudsman outcomes. It had propagated into selectors, record fields, CSS and text. Reverted in reviewed app logic only; the shared calculation modules were retained.
3. Deadline Cascade list cards used the whole record rather than steps for progress/status; browser error “cascade is not iterable” occurred after saving. Repaired and checked record, reload and valid single-envelope ICS download.
4. Professional Complaints changing regulator triggered an undefined category render function; switched to shared category data and tested SRA selection and persistence. NHS formal complaint stage is now checked in the saved record.
5. Ombudsman lookup treated objects as IDs and suppressed all choices when unsourced outcome records were withheld. It now offers an actual service-routing lookup with responsible withholding of statistics, compensation and decision timescales, including JSON output.
6. Corrected contrast issue on FOI chips and prohibited ARIA on Batch FOI authority list, then rescanned. Corrected old FOI Github link and stale NHS/GOV.UK links; ICO link updated to the authoritative current page.

The NHS official guidance says there is no set response timeframe. The existing fixed NHS 25-working-day response model therefore needs substantive review. The NHS tracker and Cascade both display an explicit private demonstration warning that these dates are illustrative, not general statutory deadlines. The remaining legal rules and generated guidance were not certified. All twelve tools must be independently validated using current, jurisdiction-specific legal sources before real use.

## External reachability exceptions

- The ICO FOI page and two Pharmacy Regulator link spellings returned HTTP 403 to automated HEAD. They are not proven unavailable to a regular browser; the ICO page was independently retrieved in web research.
- Ten legislation.gov.uk URLs returned HTTP 202, not evidence of successful retrieval. Verify manually/current versions before relying.
- The original /eviction and NHS legacy complaint links returned 404. Replaced with official alternatives; final HEAD run contains zero 404 responses.
- Status checks do not validate content, statutory dates, legal claims or every possible dynamically generated link. The detailed JSON inventory is enclosed.

## Deployment decision

**Recommend existing Ubuntu VPS for private development**: one immutable release, one user service, 13 stable local-only origins, one SSH connection (13 local forwards), no third-party frontend hosting setup, no new domain or frontend subscriptions. Vercel would provide managed delivery and TLS but each separate project requires a root configuration, stable URL and protection; a single project sharing one origin through paths would lose browser storage isolation. Public deployment is deliberately out of scope.

## Remaining checks before public release or real data

- Exercise installer service lifecycle and rollback on the actual Ubuntu user bus; test logout/linger, unavailable ports, Mac SSH and Tailscale connectivity. No VPS access was authorised or attempted.
- Test Firefox, Safari/iOS, real screen-reader flows, keyboard error recovery, zoom 200%/400%, forced colours, import/export migration, robustness to malicious or corrupted imports, complete security review and monitoring.
- Validate authoritative source data and calculations, jurisdiction/date cutoffs and limitation logic; no automated legal verification is claimed. Ombudsman outcomes are intentionally withheld pending sourced records.
- Use fictional data only. LocalStorage is not encrypted and does not follow export or origin changes automatically. Loopback and browser-origin separation are not protection against a compromised device or browser.
- Deployment compatibility patches are generated from a locked source revision, not committed upstream. Review them and start proper upstream remediation as a later change.

## Evidence

The accompanying bundle includes the source deployment directory, immutable runtime ZIP, standalone offline installer, exact browser JSON and logs, link inventory, upstream test/evaluation logs, build and reproducibility output, and hash manifest. Install and rebuild instructions are in the deployment README.

## Primary sources

- https://github.com/tarunag10/open-access-uk/pull/18
- https://github.com/tarunag10/open-access-uk/blob/08b2c85eb64b1e99b295ec6fec91588eb6edb22d/data/repositories.yml
- https://github.com/tarunag10/open-access-uk/blob/main/foi-tracker/package.json
- https://github.com/tarunag10/open-access-uk/blob/main/deadline-cascade/package.json
- https://vercel.com/docs/monorepos
- https://vercel.com/docs/monorepos/monorepo-faq
- https://www.england.nhs.uk/contact-us/feedback-and-complaints/complaint/
- https://www.gov.uk/private-renting-evictions/rules-your-landlord-must-follow
- https://ico.org.uk/for-organisations/foi

## File digests

- `open-access-uk-install.py`: `198e1b2104ba259d53ecc3dd30627f6d43da0b9e1a4f3e6fcbc8c52a27124e38`
- `open-access-uk-runtime.zip`: `52f75a25aca6cae09a0171a50e2d0a90e7e58fc0d485c2e63378a826f04bc873`
