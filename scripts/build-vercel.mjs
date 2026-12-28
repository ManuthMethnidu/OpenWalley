// Vercel Build Output API v3: compiles Next.js static export (`out/`) and publishes it with the Neon API proxy.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

execFileSync("npx", ["next", "build"], { stdio: "inherit" });

const out = ".vercel/output";
const staticDir = join(out, "static");
await rm(out, { recursive: true, force: true });
await mkdir(staticDir, { recursive: true });
await cp("out", staticDir, { recursive: true });

// Ensure clean extensionless route fallbacks work alongside legacy `.html` URLs (e.g. /sync.html?native=1).
const branchOrigin =
  process.env.NEON_BRANCH_ID && process.env.NEON_FUNCTION_HOST_SUFFIX
    ? `https://${process.env.NEON_BRANCH_ID}-hello${process.env.NEON_FUNCTION_HOST_SUFFIX}`
    : undefined;
const official =
  process.env.VERCEL_ENV === "production" &&
  process.env.VERCEL_GIT_REPO_OWNER?.toLowerCase() === "manuthmethnidu" &&
  process.env.VERCEL_GIT_REPO_SLUG?.toLowerCase() === "openwalley";
const backend =
  process.env.OW_SYNC_ORIGIN ||
  branchOrigin ||
  (official ? "https://br-solitary-fog-biz8zdoa-hello.compute.c-5.ap-southeast-1.aws.neon.tech" : undefined);

if (backend) {
  const { build } = await import("esbuild");
  await mkdir(join(staticDir, "screens/vendor"), { recursive: true });
  await build({
    entryPoints: ["scripts/neon-watch.js"],
    bundle: true,
    minify: true,
    format: "esm",
    outfile: join(staticDir, "screens/vendor/neon-watch.js"),
  });
}

await writeFile(
  join(staticDir, "trial-config.js"),
  `window.openWalleyTrial=true;window.openWalleySyncAvailable=${Boolean(backend)};\n`,
);

// Compute a deterministic release hash across static output and stamp HTML/SW without altering Next.js chunk hashes.
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const appVersion = String(pkg.version || "2.0.0").replace(/\.0$/, "");
const entries = (await readdir(staticDir, { recursive: true, withFileTypes: true }))
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name).slice(join(staticDir).length + 1))
  .sort();
const hash = createHash("sha256");
for (const file of entries) {
  hash.update(`${file}\0`).update(await readFile(join(staticDir, file)));
}
const release = hash.digest("hex").slice(0, 16);

const precacheUrls = [
  "/",
  ...entries
    .filter((f) => {
      if (f === "sw.js" || f.endsWith(".map")) return false;
      return /\.(html|js|css|txt|webmanifest|ttf|woff2|svg|png|jpg|ico)$/.test(f);
    })
    .map((f) => `/${f.replace(/\\/g, "/")}`),
];

for (const file of entries) {
  const abs = join(staticDir, file);
  if (file === "sw.js") {
    let sw = await readFile(abs, "utf8");
    sw = sw.replace(
      /const cacheName = "openwalley-shell-[^"]+";/,
      `const cacheName = "openwalley-shell-${release}";`,
    );
    sw = sw.replace(
      /const shellUrls = \[[\s\S]*?\];/,
      `const shellUrls = ${JSON.stringify([...new Set(precacheUrls)])};`,
    );
    await writeFile(abs, sw);
  } else if (file.endsWith(".html")) {
    let html = await readFile(abs, "utf8");
    const inject = `<meta name="ow-release" content="${release}"><meta name="ow-version" content="${appVersion}"><script src="/trial-config.js"></script>`;
    html = html.includes("<head>") ? html.replace("<head>", `<head>${inject}`) : html.replace(/<head([^>]*)>/, `<head$1>${inject}`);
    await writeFile(abs, html);
  }
}

const routes = [];
if (backend) {
  const url = new URL(backend);
  if (url.protocol !== "https:" || url.origin !== backend) {
    throw new Error("OW_SYNC_ORIGIN must be a bare HTTPS origin.");
  }
  routes.push({ src: "/api/(.*)", dest: `${backend}/api/$1`, headers: { "cache-control": "no-store" } });
}
routes.push({ src: "/_next/static/(.*)", headers: { "cache-control": "public, max-age=31536000, immutable" }, continue: true });
routes.push({ src: "/(.*[.](html|webmanifest)|sw\\.js|trial-config\\.js)?", headers: { "cache-control": "no-cache, must-revalidate" }, continue: true });
routes.push({ handle: "filesystem" });
routes.push({ src: "/(home|screens|sync|cookies|system)", dest: "/$1.html" });
routes.push({ src: "/(?!(?:api|_vercel|_next)/).*", status: 404, dest: "/404.html" });
await writeFile(join(out, "config.json"), JSON.stringify({ version: 3, routes }));
