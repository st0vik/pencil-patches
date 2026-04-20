# Theme-Reactive Default Theme

## Problem

Pencil stores document variables against theme axes, but its renderer originally chose the first theme value as the viewport default theme during file load:

```js
themeAxis.values[0]
```

Pencil's UI theme switch updated the app color scheme and requested a frame, but it did not update the document viewport's inherited theme or invalidate the Skia content cache.

## Patch

This patch modifies `out/editor/assets/index.js` inside `app.asar`.

It adds three methods to Pencil's variable manager class:

- `resolveDefaultThemeForColorScheme()`
- `applyDefaultThemeToViewport(rollback)`
- `syncDefaultThemeToColorScheme(rollback)`

The default theme resolver chooses `dark` or `light` only for axes that define both values. Other axes keep their first value for compatibility.

This fallback matters for files that define only `dark`, only `light`, or unrelated theme axes such as `mobile`/`desktop`. In those cases, the patch does not branch on Pencil's app theme and preserves Pencil's original first-value default behavior.

The viewport apply path sets the computed default theme on the root viewport node, then refreshes inherited theme state down the scene tree without writing explicit theme values to child frames.

The app theme React effect changes from:

```js
i && (i.colorScheme = a, i.requestFrame())
```

to:

```js
i && (
  i.colorScheme = a,
  i.variableManager.syncDefaultThemeToColorScheme(),
  i.requestFrame()
)
```

The sync method also calls:

```js
this.sceneManager.skiaRenderer.invalidateContent()
```

That invalidates the cached content canvas, which is why frames repaint after a light/dark switch.

## Compatibility

This does not add a new `auto` schema value. Files remain compatible because the patch only changes the renderer's inherited default theme selection when no explicit theme is selected on a node.
