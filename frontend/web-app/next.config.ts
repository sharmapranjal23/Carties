import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.VERCEL ? undefined : 'standalone',
  turbopack: {
    root: __dirname,
  },
  logging: {
    fetches: {
      fullUrl: true
    }
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'thumb.wikimedia.org' },
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      { protocol: 'https', hostname: 'cdn.pixabay.com' },
      { protocol: 'https', hostname: 'loremflickr.com' },
      { protocol: 'http', hostname: 'localhost' },
    ]
  },
  reactCompiler: true,
};

export default nextConfig;
