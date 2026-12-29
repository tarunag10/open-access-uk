# Development dependency runtime compatibility

The verification matrix covers Node 22 and 24 (`.nvmrc` is 22). Node 20 reached end-of-life in April 2026 and is no longer in the matrix; the current tooling in this repo requires Node 22.19+ (`@lhci/cli` 0.18 requires Node >=22.19.0, and `@axe-core/playwright` 4.14 / Stylelint 18 require Node 22.12 / 22.22). Installing the latest packages without engine enforcement can produce only warnings, even when a transitive dependency no longer supports the declared minimum.

| Dependency           | Selected | Notes                                               |
| -------------------- | -------- | --------------------------------------------------- |
| @axe-core/playwright | 4.14.x   | requires Node >=22.12 (Node 20 dropped from matrix) |
| ESLint               | 10.17.0  | compatible with Node 22.19+                         |
| Stylelint            | 18.x     | requires Node ^22.22.2 / ^24.15 / >=26              |
| @lhci/cli            | 0.18.x   | requires Node >=22.19.0                             |

The ESLint 10.17.0 direct engine range includes Node 20.19. Its newer `file-entry-cache` resolution, however, can select `flat-cache` 6.1.25 and `cacheable` 2.6.0, introducing Node 22-only versions of `hashery`, `hookified` and `qified`. The overrides retain the versions that already formed the compatible Stylelint cache graph in the reviewed baseline. In particular, `file-entry-cache` 11.1.5 is within ESLint 10.17.0's declared range and `flat-cache` 6.1.23 is within that cache package's declared range.

Each affected cache dependency is scoped to its existing major version in the overrides; there is no forced substitution across a major-version requirement. Keep the lockfile synchronized with these exact constraints. Review the overrides together when upstream supports both runtimes or the project's supported Node versions are deliberately changed.

Package engine and dependency ranges were verified against the [npm package registry](https://registry.npmjs.org/). CI must enforce engines and peer dependencies, rather than accepting warnings or using forced installs. Do not relax either the verification matrix or its tests to accommodate a dependency update.
