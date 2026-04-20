#!/usr/bin/env node
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { formatPatchList, selectPatches } from "../patches/index.mjs";
import {
  parseArgs,
  resolvePath,
  run,
  runAsar,
  timestamp
} from "./lib.mjs";

const usage = `Usage:
  npm run patch
  npm run patch -- <patch-id-or-alias> [more-patches]
  node scripts/apply-patches.mjs [patch-id-or-alias...] [options]

Options:
  --source PATH       Source Pencil.app bundle. Default: /Applications/Pencil.app
  --dest PATH         Patched app destination. Default: ~/Applications/Pencil-patched.app
  --workdir PATH      Temporary/backup directory. Default: ~/.pencil-patches
  --patch NAME        Patch id or alias. Can be repeated. Positional names also work.
  --keep-extract      Keep the extracted app.asar directory after patching
  --force             Allow a destination app name other than Pencil-patched.app
  --list              List registered patches

Available patches:
${formatPatchList()}
`;

function warnIfRunning(appPath) {
  const binaryPath = join(appPath, "Contents", "MacOS", "Pencil");
  const result = run("pgrep", ["-fl", binaryPath], { capture: true });
  if (result.trim()) {
    console.warn(`Warning: a Pencil process appears to be running from ${appPath}. Quit it before launching the rebuilt app.`);
  }
}

function selectedPatchNames(args) {
  return [...args._, ...(args.patch ?? [])];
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
  const sourceApp = resolvePath(args.source ?? "/Applications/Pencil.app");
  const destApp = resolvePath(args.dest ?? join(homedir(), "Applications", "Pencil-patched.app"));
  const workdir = resolvePath(args.workdir ?? join(homedir(), ".pencil-patches"));

  if (sourceApp === destApp) {
    throw new Error("Refusing to patch in place. Use a separate --dest app bundle.");
  }
  if (!args.force && basename(destApp) !== "Pencil-patched.app") {
    throw new Error(`Refusing to overwrite ${destApp}. Use --force if this destination is intentional.`);
  }

  const sourceAsar = join(sourceApp, "Contents", "Resources", "app.asar");
  if (!existsSync(sourceAsar)) throw new Error(`Missing source ASAR: ${sourceAsar}`);

  const extractDir = join(workdir, "app-extract");
  const patchedAsar = join(workdir, "app-patched.asar");
  const patchedUnpacked = `${patchedAsar}.unpacked`;
  const backupAsar = join(workdir, `app.asar.bak-${timestamp()}`);

  mkdirSync(workdir, { recursive: true });
  mkdirSync(dirname(destApp), { recursive: true });

  try {
    warnIfRunning(destApp);
  } catch {
    // pgrep returns non-zero when there is no match; that is fine.
  }

  console.log(`Backing up source ASAR to ${backupAsar}`);
  copyFileSync(sourceAsar, backupAsar);

  rmSync(extractDir, { recursive: true, force: true });
  rmSync(patchedAsar, { force: true });
  rmSync(patchedUnpacked, { recursive: true, force: true });

  console.log("Extracting source app.asar");
  runAsar(["extract", sourceAsar, extractDir]);

  const touchedFiles = new Set();
  const readText = (assetPath) => readFileSync(join(extractDir, assetPath), "utf8");
  const writeText = (assetPath, contents) => {
    writeFileSync(join(extractDir, assetPath), contents);
    touchedFiles.add(assetPath);
  };

  for (const patch of selected) {
    console.log(`Applying ${patch.id}`);
    const result = patch.apply({
      appDir: extractDir,
      readText,
      writeText,
      run
    });
    for (const note of result?.notes ?? []) console.log(`  - ${note}`);
  }

  const syntaxCheckFiles = new Set(selected.flatMap((patch) => patch.syntaxCheckFiles ?? []));
  for (const assetPath of syntaxCheckFiles) {
    console.log(`Checking syntax: ${assetPath}`);
    run(process.execPath, ["--check", join(extractDir, assetPath)]);
  }

  console.log(`Copying ${sourceApp} to ${destApp}`);
  rmSync(destApp, { recursive: true, force: true });
  run("ditto", [sourceApp, destApp]);

  console.log("Packing patched app.asar");
  runAsar(["pack", extractDir, patchedAsar, "--unpack-dir", "node_modules"]);

  copyFileSync(patchedAsar, join(destApp, "Contents", "Resources", "app.asar"));
  if (existsSync(patchedUnpacked)) {
    run("ditto", [patchedUnpacked, join(destApp, "Contents", "Resources", "app.asar.unpacked")]);
  }

  for (const executable of [
    "Contents/Resources/app.asar.unpacked/out/assets/bun-darwin-arm64",
    "Contents/Resources/app.asar.unpacked/out/mcp-server-darwin-arm64"
  ]) {
    const executablePath = join(destApp, executable);
    if (existsSync(executablePath)) chmodSync(executablePath, 0o755);
  }

  console.log("Signing patched app");
  run("codesign", ["--force", "--deep", "--sign", "-", destApp]);
  run("codesign", ["--verify", "--deep", "--strict", "--verbose=1", destApp]);

  if (!args["keep-extract"]) {
    rmSync(extractDir, { recursive: true, force: true });
  }

  console.log(`Patched app ready: ${destApp}`);
  console.log(`Applied patches: ${selected.map((patch) => patch.id).join(", ")}`);
  console.log(`Touched files: ${touchedFiles.size ? [...touchedFiles].join(", ") : "none"}`);
  console.log(`Source backup: ${relative(process.cwd(), backupAsar).startsWith("..") ? backupAsar : relative(process.cwd(), backupAsar)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
