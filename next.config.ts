import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every surface here is per-request (cookies, locale, live DB), so the
  // classic dynamic model is used instead of Cache Components.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
