# Patch Modules

Each patch lives in its own directory under `patches/` and exports a `patch` object from `index.mjs`.

Minimum module shape:

```js
export const patch = {
  id: "short-stable-id",
  aliases: ["optional-short-name"],
  title: "Human readable title",
  description: "One-line summary for patch:list",
  files: ["out/editor/assets/index.js"],
  syntaxCheckFiles: ["out/editor/assets/index.js"],
  apply({ readText, writeText }) {
    const source = readText("out/editor/assets/index.js");
    writeText("out/editor/assets/index.js", source);
    return { changed: false, notes: ["Already applied"] };
  },
  verify({ readText }) {
    const source = readText("out/editor/assets/index.js");
    if (!source.includes("expected marker")) throw new Error("Patch missing");
    return { notes: ["Verified marker"] };
  }
};
```

Register new patch modules in `patches/index.mjs`.

Patch modules should stay focused on code transformation and verification. App extraction, ASAR packing, signing, backups, and CLI parsing belong in the shared scripts.

