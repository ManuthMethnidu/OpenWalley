import fs from "node:fs";
import path from "node:path";

const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8"));
const appVersion = String(pkg.version || "2.1.0").replace(/\.0$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: false,
  env: {
    NEXT_PUBLIC_OW_VERSION: appVersion,
  },
  images: {
    unoptimized: true,
  },
  transpilePackages: ["@astryxdesign/core", "@astryxdesign/theme-neutral"],
  turbopack: {
    root: path.resolve("."),
  },
};

export default nextConfig;
