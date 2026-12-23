import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { shopifyDeployArgs, withRustupFirst } from "../../../../scripts/deploy-app.mjs";

describe("deploy-app", () => {
  const shim = mkdtempSync(join(tmpdir(), "shims-"));

  it("puts the rustup shim dir first, reusing the existing Path key", () => {
    const env = withRustupFirst({ Path: "C:\\msi\\bin", HOME: "h" }, shim);
    expect(env.Path).toBe(`${shim}${delimiter}C:\\msi\\bin`);
    expect(Object.keys(env).filter((k) => k.toLowerCase() === "path")).toEqual(["Path"]);
  });

  it("leaves env untouched when the shim dir is missing", () => {
    const env = { PATH: "/usr/bin" };
    expect(withRustupFirst(env, join(shim, "nope"))).toBe(env);
  });

  it("passes flags and spaced values through as separate argv entries with an explicit --path", () => {
    const args = shopifyDeployArgs("shopify.app.toml", ["--allow-updates", "--message", "some text here"]);
    expect(args.slice(1, 5)).toEqual(["app", "deploy", "--config", "shopify.app.toml"]);
    expect(args.slice(5, 7)).toEqual(["--path", join(__dirname, "../..")]);
    expect(args.slice(7)).toEqual(["--allow-updates", "--message", "some text here"]);
    expect(args[0]).toMatch(/@shopify[\\/]cli[\\/]bin[\\/]run\.js$/);
  });
});
