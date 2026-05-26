/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@prestige/shared"],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
