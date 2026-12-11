import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Program uploads (.xlsx) and evidence reports (up to six photos of 10 MB each, with their
    // small copies) go through Server Actions; 1 MB is too small for either.
    serverActions: { bodySizeLimit: '64mb' },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
