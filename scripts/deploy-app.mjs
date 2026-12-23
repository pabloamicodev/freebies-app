/** Usage: node scripts/deploy-app.mjs <shopify.app*.toml> [shopify deploy flags]. Deploys one app with its own extension host, then restores the HPN default even on failure. */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const ADMIN = join(SCRIPTS, "../apps/shopify-admin");

// The rustup shims honor rust-toolchain.toml; an MSI cargo earlier on PATH ignores the pin and lacks the wasm target.
export function withRustupFirst(env, shimDir = join(homedir(), ".cargo", "bin")) {
  if (!existsSync(shimDir)) return env;
  const key = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
  return { ...env, [key]: [shimDir, env[key]].filter(Boolean).join(delimiter) };
}

// Run the CLI through node, not `pnpm exec`: no shell to split quoted args, and the CLI prefers INIT_CWD (set by pnpm to a wrong dir) over cwd, hence the explicit --path.
export function shopifyDeployArgs(config, extra) {
  const cli = createRequire(join(ADMIN, "package.json")).resolve("@shopify/cli/package.json");
  return [join(dirname(cli), "bin/run.js"), "app", "deploy", "--config", config, "--path", ADMIN, ...extra];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = process.argv[2];
  if (!config) throw new Error("usage: deploy-app.mjs <toml>");
  const writer = join(SCRIPTS, "write-extension-app-url.mjs");
  const write = (toml) => spawnSync(process.execPath, [writer, toml], { stdio: "inherit" });

  let status = 1;
  try {
    write(config);
    status =
      spawnSync(process.execPath, shopifyDeployArgs(config, process.argv.slice(3)), {
        stdio: "inherit",
        cwd: ADMIN,
        env: withRustupFirst(process.env),
      }).status ?? 1;
  } finally {
    write("shopify.app.toml");
  }
  process.exit(status);
}
