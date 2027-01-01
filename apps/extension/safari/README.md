# OpenHeaders for Safari

The macOS app that carries the Safari build of the extension to the Mac App
Store. Safari installs web extensions only from inside a signed containing
app, so this folder holds that app: one window that shows whether the
extension is enabled in Safari and whether the Open Headers desktop app is
running on this computer, plus the extension's native endpoint, which the
product never calls.

## Layout

- `OpenHeaders for Safari.xcodeproj` — the Xcode project, two targets: the
  app and the Safari web extension. The extension target's resources are
  references into `../dist/safari`, the output of `pnpm run build:safari`,
  so the project never copies the extension and a rebuild is picked up as is.
- `App/` — the app: the window (`ViewController.swift`, `Resources/`), the
  icon set, the privacy manifest.
- `Extension/` — the `SafariWebExtensionHandler`, which answers nothing.
- `upload-ordinal.json` — the last build-number ordinal uploaded for the
  current version. Committed with every release. The release also asks
  the store which builds it holds, and the next ordinal is past both.

## Versions

Both numbers derive from the extension's package version and are written
by `pnpm run version:safari`, never typed into Xcode:

- `MARKETING_VERSION` — the package CalVer verbatim (`2026.10.3`).
- `CURRENT_PROJECT_VERSION` — `YYYYMMPP.N`: the CalVer with the month and
  patch zero-padded, then the upload ordinal (`20261003.1`). App Store
  Connect refuses a build number it has seen, and a rejected or failed
  upload burns its number, so the ordinal only grows within a version.

## Release

```sh
APPLE_TEAM_ID=… ASC_KEY_PATH=… ASC_KEY_ID=… ASC_ISSUER_ID=… \
  pnpm run release:safari               # the whole release, submitted for review
  pnpm run release:safari -- --dry-run  # read the store and say what a run would do
```

One command builds the extension, asks the store what it holds,
archives, uploads, then makes the store's version, sets what is new in
its nine languages, attaches the build and submits it for review.
`--no-submit` stops with the build attached. The store is read before
anything is spent: a version it already holds, or another one in
review, ends the run with nothing sent, and a build it already holds of
this version is taken up in place of a new upload (`--new-build` uploads
another).

What is new is the changelog entry's highlights: the entry's own in
English, and `changelog/extension/<year>/highlights/<version>.json`
beside it in the eight other languages. A release without that file
makes no version.

`--skip-build` archives the existing `dist/safari`; `--no-upload` exports
a signed package under `archive/` and asks the store nothing. The
ordinal is bumped on every attempt either way; commit
`upload-ordinal.json` afterwards.

The API key needs the App Manager role, which uploads but cannot create
the Mac App Store provisioning profile. On a Mac that has never signed
this app, run the ritual once with `--xcode-account`: the ASC variables
are not read and the account signed in to Xcode provisions and uploads;
the next run with the key takes that build up.
The Apple Distribution and Mac Installer Distribution certificates come
from Xcode › Settings › Accounts › Manage Certificates. The app's
category is Developer Tools, set in `App/Info.plist`.

The extension target's minimum Safari is 18.4 (`strict_min_version` in the
manifest); the app's minimum macOS is 15.4 (`MACOSX_DEPLOYMENT_TARGET`).
