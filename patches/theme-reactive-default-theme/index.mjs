import {
  assertContains,
  assertMatches,
  rendererAssetPath,
  replaceOnce
} from "../../scripts/lib.mjs";

const syncInvalidationPattern = /syncDefaultThemeToColorScheme\(e\)\s*\{[\s\S]*?skiaRenderer\.invalidateContent\(\)/;

export const injectedVariableManagerMethods =
  'resolveDefaultThemeForColorScheme(){return new Map(Array.from(this._themes.entries()).filter(([e,n])=>n.values.length!==0).map(([e,n])=>{const i=n.values.find(o=>String(o).toLowerCase()==="dark"),r=n.values.find(o=>String(o).toLowerCase()==="light"),s=i&&r?this.sceneManager.colorScheme==="dark"?i:r:void 0;return[e,s??n.values[0]]}))}applyDefaultThemeToViewport(e){const n=this.sceneManager.scenegraph.getViewportNode();n.unsafeApplyChanges({theme:this._defaultTheme},e);const i=[n];for(let r=0;r<i.length;r++){const o=i[r];for(const s of o.children)s._properties.inheritedTheme=o._properties.effectiveTheme,i.push(s)}}syncDefaultThemeToColorScheme(e){const n=this.resolveDefaultThemeForColorScheme();if(LXe(this._defaultTheme,n))return;this._defaultTheme=n,this.applyDefaultThemeToViewport(e),this.sceneManager.skiaRenderer.invalidateContent(),this._listeners.forEach(i=>{i()})}';

export function chooseDefaultThemeValue(values, colorScheme) {
  const dark = values.find((value) => String(value).toLowerCase() === "dark");
  const light = values.find((value) => String(value).toLowerCase() === "light");
  const matchedScheme = dark && light ? (colorScheme === "dark" ? dark : light) : undefined;
  return matchedScheme ?? values[0];
}

function isApplied(source) {
  return (
    source.includes("resolveDefaultThemeForColorScheme") &&
    source.includes("applyDefaultThemeToViewport") &&
    source.includes("syncDefaultThemeToColorScheme") &&
    source.includes("variableManager.syncDefaultThemeToColorScheme()") &&
    syncInvalidationPattern.test(source)
  );
}

function patchRendererBundle(source) {
  if (isApplied(source)) return { code: source, changed: false };

  if (source.includes("syncDefaultThemeToColorScheme")) {
    throw new Error("Renderer bundle already contains a partial theme patch. Start from the original Pencil.app or update this patch module.");
  }

  let code = source;

  code = replaceOnce(
    code,
    "get variables(){return this._variables}addListener(e){",
    `get variables(){return this._variables}${injectedVariableManagerMethods}addListener(e){`,
    "variable manager method insertion"
  );

  code = replaceOnce(
    code,
    "this._defaultTheme=new Map(Array.from(this._themes.entries()).filter(([r,o])=>o.values.length!==0).map(([r,o])=>[r,o.values[0]])),this.sceneManager.scenegraph.getViewportNode().unsafeApplyChanges({theme:this._defaultTheme},n)",
    "this._defaultTheme=this.resolveDefaultThemeForColorScheme(),this.applyDefaultThemeToViewport(n)",
    "unsafeSetThemes default theme replacement"
  );

  code = replaceOnce(
    code,
    "i&&(i.colorScheme=a,i.requestFrame())",
    "i&&(i.colorScheme=a,i.variableManager.syncDefaultThemeToColorScheme(),i.requestFrame())",
    "theme switch effect replacement"
  );

  return { code, changed: true };
}

function verifyRendererBundle(source) {
  assertContains(source, "resolveDefaultThemeForColorScheme", "default theme resolver");
  assertContains(source, "applyDefaultThemeToViewport", "viewport theme applier");
  assertContains(source, "syncDefaultThemeToColorScheme", "theme sync method");
  assertContains(source, "variableManager.syncDefaultThemeToColorScheme()", "React theme switch hook");
  assertMatches(source, syncInvalidationPattern, "Skia content invalidation inside theme sync");
}

export const patch = {
  id: "theme-reactive-default-theme",
  aliases: ["theme-reactive", "theme"],
  title: "Theme-Reactive Default Theme",
  description: "Make inherited/default document themes follow Pencil's light/dark app theme.",
  files: [rendererAssetPath],
  syntaxCheckFiles: [rendererAssetPath],
  apply({ readText, writeText }) {
    const original = readText(rendererAssetPath);
    const { code, changed } = patchRendererBundle(original);
    if (changed) writeText(rendererAssetPath, code);
    verifyRendererBundle(code);
    return {
      changed,
      notes: [
        changed
          ? "Patched renderer variable manager and theme switch hook"
          : "Renderer theme patch already present"
      ]
    };
  },
  verify({ readText }) {
    verifyRendererBundle(readText(rendererAssetPath));
    return { notes: ["Renderer theme patch markers present"] };
  }
};
