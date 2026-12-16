import type { NextConfig } from "next";

const buildVersion =
  process.env.NEXT_PUBLIC_BUILD_VERSION ??
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ??
  Date.now().toString(36);

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_VERSION: buildVersion,
  },
  async redirects() {
    return [
      { source: "/diretor-de-turma", destination: "/teacher/minha-turma", permanent: true },
      { source: "/diretor-de-turma/dashboard", destination: "/teacher/minha-turma", permanent: true },
      {
        source: "/diretor-de-turma/estatistica-da-turma",
        destination: "/teacher/estatistica-da-turma",
        permanent: true,
      },
      {
        source: "/diretor-de-turma/pauta-trimestral",
        destination: "/teacher/pauta-da-turma",
        permanent: true,
      },
      { source: "/diretor-de-turma/perfil", destination: "/teacher/perfil", permanent: true },
      { source: "/forgot-password", destination: "/login", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
