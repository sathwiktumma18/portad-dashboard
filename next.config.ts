import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },

  allowedDevOrigins: ["10.96.147.214"],

  ...(isGitHubPages
    ? {
        output: "export" as const,
        basePath,
        trailingSlash: true,
        images: {
          unoptimized: true,
        },
      }
    : {}),

  ...(!isGitHubPages
    ? {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                {
                  key: "X-Content-Type-Options",
                  value: "nosniff",
                },
                {
                  key: "Referrer-Policy",
                  value: "strict-origin-when-cross-origin",
                },
                {
                  key: "X-Frame-Options",
                  value: "DENY",
                },
              ],
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
