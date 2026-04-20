#!/usr/bin/env node
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { formatPatchList, selectPatches } from "../patches/index.mjs";
import {
  parseArgs,
  resolvePath,
  run,
  runAsar
} from "./lib.mjs";

const usage = `Usage:
  npm run verify
  npm run verify -- <patch-id-or-alias> [more-patches]
  node scripts/verify-patches.mjs [patch-id-or-alias...] [options]

Options:
  --app PATH      Patched Pencil.app bundle. Default: ~/Applications/Pencil-patched.app
  --patch NAME    Patch id or alias. Can be repeated. Positional names also work.
  --list          List registered patches

Available patches:
${formatPatchList()}
`;

function selectedPatchNames(args) {
  return [...args._, ...(args.patch ?? [])];
}

function cacheKey(assetPath) {
  return assetPath.replace(/[^a-zA-Z0-9_.-]/g, "__");
}

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(usage);
    return;
  }
  if (args.list) {
    console.log(formatPatchList());
    return;
  }

  const selected = selectPatches(selectedPatchNames(args));
  const app = resolvePath(args.app ?? join(homedir(), "Applications", "Pencil-patched.app"));
  const asarPath = join(app, "Contents", "Resources", "app.asar");
  if (!existsSync(asarPath)) throw new Error(`Missing app.asar: ${asarPath}`);

  const verifyDir = mkdtempSync(join(tmpdir(), "pencil-patches-verify-"));
  const cache = new Map();

  try {
    const readText = (assetPath) => {
      if (cache.has(assetPath)) return cache.get(assetPath).contents;
      const extractedName = basename(assetPath);
      const extractedPath = join(verifyDir, extractedName);
      rmSync(extractedPath, { force: true });
      runAsar(["extract-file", asarPath, assetPath], { cwd: verifyDir });
      const contents = readFileSync(extractedPath, "utf8");
      const stablePath = join(verifyDir, cacheKey(assetPath));
      writeFileSync(stablePath, contents);
      cache.set(assetPath, { contents, path: stablePath });
      return contents;
    };

    for (const patch of selected) {
      console.log(`Verifying ${patch.id}`);
      const result = patch.verify({ readText, appPath: app, run });
      for (const note of result?.notes ?? []) console.log(`  - ${note}`);
    }

    const syntaxCheckFiles = new Set(selected.flatMap((patch) => patch.syntaxCheckFiles ?? []));
    for (const assetPath of syntaxCheckFiles) {
      readText(assetPath);
      console.log(`Checking syntax: ${assetPath}`);
      run(process.execPath, ["--check", cache.get(assetPath).path]);
    }

    run("codesign", ["--verify", "--deep", "--strict", "--verbose=1", app]);
    console.log(`Patch set verified: ${app}`);
    console.log(`Verified patches: ${selected.map((patch) => patch.id).join(", ")}`);
  } finally {
    rmSync(verifyDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
