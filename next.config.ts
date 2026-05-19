import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'www.skfans.com.pk',
      },
    ],
  },
};

export default nextConfig;
