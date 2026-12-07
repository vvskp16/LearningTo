import type { NextConfig } from "next";

// Where the FastAPI server listens. The browser only ever talks to /api here.
const API_ORIGIN = process.env.LEARNINGTO_API_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` }];
  },
};

export default nextConfig;
