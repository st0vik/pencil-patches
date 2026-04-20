import { patch as themeReactiveDefaultTheme } from "./theme-reactive-default-theme/index.mjs";

export const patches = [
  themeReactiveDefaultTheme
];

export function patchKeys(patch) {
  return [patch.id, ...(patch.aliases ?? [])];
}

export function formatPatchList() {
  return patches
    .map((patch) => {
      const aliases = patch.aliases?.length ? ` (${patch.aliases.join(", ")})` : "";
      return `  ${patch.id}${aliases}\n    ${patch.description}`;
    })
    .join("\n");
}

export function selectPatches(names = []) {
  if (names.length === 0) return patches;

  const byName = new Map();
  for (const patch of patches) {
    for (const key of patchKeys(patch)) {
      byName.set(key, patch);
    }
  }

  const selected = [];
  const selectedIds = new Set();
  for (const name of names) {
    const patch = byName.get(name);
    if (!patch) {
      throw new Error(`Unknown patch "${name}". Available patches:\n${formatPatchList()}`);
    }
    if (!selectedIds.has(patch.id)) {
      selected.push(patch);
      selectedIds.add(patch.id);
    }
  }

  return selected;
}

