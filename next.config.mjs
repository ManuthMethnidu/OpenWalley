import path from "node:path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  transpilePackages: ["@astryxdesign/core", "@astryxdesign/theme-neutral"],
  turbopack: {
    root: path.resolve("."),
  },
};

export default nextConfig;
