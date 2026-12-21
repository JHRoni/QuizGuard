/** @type {import('next').NextConfig} */
const API_URL = process.env.API_URL || 'http://localhost:4000';

module.exports = {
  reactStrictMode: true,
  // one build worker keeps `next build` within the memory of small laptops
  experimental: { cpus: 1, workerThreads: false },
  // The browser only talks to this Next.js app; /api/* is forwarded to the Express server.
  // Same origin = login cookies just work, no CORS setup needed.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};
