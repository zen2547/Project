import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Cache Components (Next 16): public data is cached with "use cache" + cacheLife,
  // anything that reads the session streams in behind <Suspense>.
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // TMDB pictures load straight from TMDB's CDN at a fitting width (src/lib/image-loader.ts),
    // outside the host's image quota. Trailer covers still go through the optimizer, so the
    // browser never calls YouTube before play.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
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

// next-intl reads src/i18n/request.ts for each render (docs/web/SPEC-web-i18n.md).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
