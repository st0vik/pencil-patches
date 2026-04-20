import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chooseDefaultThemeValue,
  injectedVariableManagerMethods
} from "../patches/theme-reactive-default-theme/index.mjs";

describe("theme-reactive-default-theme", () => {
  it("chooses dark and light when both theme values exist", () => {
    assert.equal(chooseDefaultThemeValue(["dark", "light"], "dark"), "dark");
    assert.equal(chooseDefaultThemeValue(["dark", "light"], "light"), "light");
    assert.equal(chooseDefaultThemeValue(["light", "dark"], "dark"), "dark");
    assert.equal(chooseDefaultThemeValue(["light", "dark"], "light"), "light");
  });

  it("matches dark and light case-insensitively without changing stored values", () => {
    assert.equal(chooseDefaultThemeValue(["Dark", "Light"], "dark"), "Dark");
    assert.equal(chooseDefaultThemeValue(["Dark", "Light"], "light"), "Light");
  });

  it("falls back to the first theme value when dark is missing", () => {
    assert.equal(chooseDefaultThemeValue(["light"], "dark"), "light");
    assert.equal(chooseDefaultThemeValue(["light"], "light"), "light");
    assert.equal(chooseDefaultThemeValue(["brand", "light"], "dark"), "brand");
  });

  it("falls back to the first theme value when light is missing", () => {
    assert.equal(chooseDefaultThemeValue(["dark"], "dark"), "dark");
    assert.equal(chooseDefaultThemeValue(["dark"], "light"), "dark");
    assert.equal(chooseDefaultThemeValue(["brand", "dark"], "light"), "brand");
  });

  it("keeps Pencil's original first-value behavior for non light/dark axes", () => {
    assert.equal(chooseDefaultThemeValue(["mobile", "desktop"], "dark"), "mobile");
    assert.equal(chooseDefaultThemeValue(["mobile", "desktop"], "light"), "mobile");
  });

  it("injects a guarded resolver so partial dark/light axes do not branch", () => {
    assert.match(injectedVariableManagerMethods, /const i=.*"dark".*r=.*"light".*s=i&&r\?/);
    assert.match(injectedVariableManagerMethods, /return\[e,s\?\?n\.values\[0\]\]/);
  });
});

