import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

execFileSync("npx", ["next", "build"], { stdio: "inherit" });

const webDir = new URL("../build/mobile/", import.meta.url).pathname;
const source = new URL("../out/", import.meta.url).pathname;
await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });
await cp(source, webDir, { recursive: true });

const { build } = await import("esbuild");
await mkdir(join(webDir, "screens/vendor"), { recursive: true });
await build({
  entryPoints: ["scripts/neon-watch.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: join(webDir, "screens/vendor/neon-watch.js"),
});

await cp(
  new URL("../node_modules/@capacitor/core/dist/capacitor.js", import.meta.url),
  join(webDir, "capacitor-runtime.js"),
);

const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const appVersion = String(pkg.version || "2.0.0").replace(/\.0$/, "");
await writeFile(
  join(webDir, "trial-config.js"),
  "window.openWalleyTrial = true;\nwindow.openWalleySyncAvailable = true;\n",
);

const inject = `<meta name="ow-version" content="${appVersion}"><script src="/capacitor-runtime.js"></script><script src="/trial-config.js"></script>`;
for (const name of ["index", "home", "screens", "sync", "cookies", "system", "404"]) {
  const file = join(webDir, `${name}.html`);
  try {
    let html = await readFile(file, "utf8");
    html = html.includes("<head>") ? html.replace("<head>", `<head>${inject}`) : html.replace(/<head([^>]*)>/, `<head$1>${inject}`);
    await writeFile(file, html);
  } catch {}
}
