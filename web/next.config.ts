import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (Next 16): public data is cached with "use cache" + cacheLife,
  // anything that reads the session streams in behind <Suspense>.
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Posters, backdrops and People photos come from the TMDB Import (ADR 0003). Trailer covers
    // come from YouTube through the optimizer, so the browser never calls YouTube before play.
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" },
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
    ],
  },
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
