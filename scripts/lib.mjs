import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const rendererAssetPath = "out/editor/assets/index.js";

const scriptDir = dirname(fileURLToPath(import.meta.url));
export const repoRoot = dirname(scriptDir);

const booleanFlags = new Set(["help", "force", "keep-extract", "list"]);
const repeatableValueFlags = new Set(["patch"]);

export function expandPath(path) {
  if (path === "~") return homedir();
  if (path.startsWith("~/")) return join(homedir(), path.slice(2));
  return path;
}

export function resolvePath(path) {
  return resolve(expandPath(path));
}

export function parseArgs(argv) {
  const parsed = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      parsed._.push(arg);
      continue;
    }

    const key = arg.slice(2);
    if (booleanFlags.has(key)) {
      parsed[key] = true;
      continue;
    }

    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }
    if (repeatableValueFlags.has(key)) {
      parsed[key] ??= [];
      parsed[key].push(value);
    } else {
      parsed[key] = value;
    }
    i += 1;
  }
  return parsed;
}

export function replaceOnce(source, from, to, label) {
  const count = source.split(from).length - 1;
  if (count !== 1) {
    throw new Error(`Expected exactly one ${label} match, found ${count}. Pencil may have changed; inspect ${rendererAssetPath}.`);
  }
  return source.replace(from, to);
}

export function assertContains(source, needle, label) {
  if (!source.includes(needle)) throw new Error(`Missing ${label}: ${needle}`);
}

export function assertMatches(source, pattern, label) {
  if (!pattern.test(source)) throw new Error(`Missing ${label}: ${pattern}`);
}

export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    encoding: "utf8",
    stdio: options.capture ? "pipe" : "inherit"
  });

  if (result.status !== 0) {
    const details = options.capture
      ? `\n${result.stdout ?? ""}${result.stderr ?? ""}`.trimEnd()
      : "";
    throw new Error(`Command failed: ${command} ${args.join(" ")}${details ? `\n${details}` : ""}`);
  }

  return result.stdout ?? "";
}

export function runAsar(args, options = {}) {
  const localAsar = join(repoRoot, "node_modules", ".bin", "asar");
  if (existsSync(localAsar)) return run(localAsar, args, options);
  return run("npx", ["--yes", "asar", ...args], options);
}

export function timestamp() {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z").replace("T", "-");
}
