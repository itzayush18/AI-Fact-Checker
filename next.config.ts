import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // NVIDIA_API_KEY stays server-side only (not exposed to browser)
  serverExternalPackages: ["axios"],
};

export default nextConfig;
