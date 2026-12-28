# Development dependency runtime compatibility

The verification matrix continues to cover Node 20 and 22. The current ESLint and Stylelint versions require at least Node 20.19 and Node 22.13 where applicable. Installing the latest packages without engine enforcement can produce only warnings, even when a transitive dependency no longer supports Node 20.

For this update, retain the existing Playwright 1.66.1 update and use these compatible release versions:

| Dependency           | Selected | Deferred                                               |
| -------------------- | -------- | ------------------------------------------------------ |
| @axe-core/playwright | 4.13.0   | 4.14.x requires Node 22.12 or newer                    |
| ESLint               | 10.17.0  | No newer release than this one was under review        |
| Stylelint            | 17.16.0  | 18.x requires Node 22.22.2 or newer supported branches |

The ESLint 10.17.0 direct engine range includes Node 20.19. Its newer `file-entry-cache` resolution, however, can select `flat-cache` 6.1.25 and `cacheable` 2.6.0, introducing Node 22-only versions of `hashery`, `hookified` and `qified`. The overrides retain the versions that already formed the compatible Stylelint cache graph in the reviewed baseline. In particular, `file-entry-cache` 11.1.5 is within ESLint 10.17.0's declared range and `flat-cache` 6.1.23 is within that cache package's declared range.

Each affected cache dependency is scoped to its existing major version in the overrides; there is no forced substitution across a major-version requirement. Keep the lockfile synchronized with these exact constraints. Review the overrides together when upstream supports both runtimes or the project's supported Node versions are deliberately changed.

Package engine and dependency ranges were verified against the [npm package registry](https://registry.npmjs.org/). CI must enforce engines and peer dependencies, rather than accepting warnings or using forced installs. Do not relax either the verification matrix or its tests to accommodate a dependency update.
