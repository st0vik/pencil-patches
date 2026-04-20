# Pencil Patch Kit

This repo contains local patches for Pencil on macOS. The patch runner rebuilds a separate app bundle from the installed Pencil app, applies registered patch modules, repacks `app.asar`, and ad-hoc signs the result.

The original app at `/Applications/Pencil.app` is not modified. By default, the runner writes the patched build under the current user's Applications folder.

## Commands

List available patches:

```sh
npm run patch:list
```

Apply every registered patch:

```sh
npm run patch
```

Apply one patch by id or alias:

```sh
npm run patch -- theme
```

Verify every registered patch in the patched app:

```sh
npm run verify
```

Verify one patch:

```sh
npm run verify -- theme
```

Run patch module regression tests:

```sh
npm test
```

Override paths when needed:

```sh
node scripts/apply-patches.mjs \
  --source /Applications/Pencil.app \
  --dest ~/Applications/Pencil-patched.app \
  --workdir ~/.pencil-patches
```

## Registered Patches

### `theme-reactive-default-theme`

Aliases: `theme-reactive`, `theme`

- Theme axes that contain both `dark` and `light` values follow Pencil's current app color scheme.
- Theme axes without both values keep their first defined value, matching Pencil's original default behavior. This is covered by regression tests for missing `dark`, missing `light`, and non light/dark axes.
- Explicit frame/component theme choices still win. The patch only changes inherited/default theme behavior.
- Theme switches invalidate Pencil's Skia content cache so frames repaint immediately.

Detailed notes live in [patches/theme-reactive-default-theme/README.md](patches/theme-reactive-default-theme/README.md).

## Adding Patches

Add a directory under `patches/`, export a `patch` object from `index.mjs`, and register it in [patches/index.mjs](patches/index.mjs).

The patch module owns transformation and verification only. Shared scripts handle extraction, backup, ASAR packing, signing, and CLI plumbing. See [patches/README.md](patches/README.md) for the module contract.

## Compatibility Wrappers

These old one-off script names still work and delegate to the generic patch runner:

```sh
node scripts/apply-theme-reactive-patch.mjs
node scripts/verify-theme-reactive-patch.mjs
```

## Tooling

The script uses `asar` through `node_modules/.bin/asar` when installed, otherwise it falls back to `npx --yes asar`.

The patched app is ad-hoc signed with:

```sh
codesign --force --deep --sign - ~/Applications/Pencil-patched.app
```
