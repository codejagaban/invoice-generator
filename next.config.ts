import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: ".",
  },
  experimental: {
    // Lets a page change cross-fade: the old page fades out as the new one
    // fades in (see the ViewTransition in AppShell).
    viewTransition: true,
  },
  serverExternalPackages: ["bcryptjs", "pg"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
};

export default nextConfig;
