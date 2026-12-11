import path from "node:path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  devIndicators: false,
  reactStrictMode: true,
  outputFileTracingRoot: process.env.VERCEL
    ? process.cwd()
    : path.resolve(process.cwd(), "../..")
};

export default nextConfig;
