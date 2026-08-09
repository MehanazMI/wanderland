import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Pin the workspace root so Next doesn't walk up to the home directory
  // (which happens to be a git/npm root on this machine).
  turbopack: {
    root: path.resolve("."),
  },
};

export default nextConfig;
