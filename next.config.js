const path = require("path");
const fs = require("fs");
const portalRedirects = require("./src/lib/portal-redirects.json");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No anunciar el framework en cada respuesta.
  poweredByHeader: false,
  // Evita que Next.js confunda el workspace root con directorios padre
  outputFileTracingRoot: path.join(__dirname),
  async redirects() {
    return Object.entries(portalRedirects).map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
  },
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "storage.googleapis.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.cloudfront.net" },
      { protocol: "https", hostname: "**.s3.**.amazonaws.com" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
    ],
  },
  // Las respuestas de la API del portal son de una sesión autenticada: no deben guardarse en cachés compartidas ni del navegador
  // (los rewrites heredaban `public, max-age=0, must-revalidate`).
  async headers() {
    return [
      {
        source: "/api/v1/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },

  // Proxy API calls through Next.js to avoid cross-origin cookie issues on mobile (iOS Safari)
  // Falls back to localhost:3000 when NEXT_PUBLIC_API_GATEWAY_URL is not set (e.g. local builds)
  async rewrites() {
    const apiBase =
      process.env.NEXT_PUBLIC_API_GATEWAY_URL || "http://localhost:3000";
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiBase}/api/v1/:path*`,
      },
      {
        source: "/api/media/:path*",
        destination: `${apiBase}/api/media/:path*`,
      },
      {
        source: "/media/:path*",
        destination: `${apiBase}/media/:path*`,
      },
    ];
  },
  experimental: {
    // El proxy de rewrites corta a los 30 s por defecto; la lectura de etiqueta
    // con IA (visión, hasta 90 s en el gateway) y el onboarding de producto con
    // IA (foto + etiquetas, hasta 120 s en el gateway) necesitan más margen.
    proxyTimeout: 130_000,
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  webpack: (config) => {
    // Resolución de fuente directa de origen-UXLibrary (sin build previo)
    config.resolve.alias["@ux-lib"] = path.join(
      __dirname,
      "../origen-UXLibrary/src",
    );
    config.resolve.alias["@/components/ui/atoms"] = path.join(
      __dirname,
      "../origen-UXLibrary/src/compat/dashboard/atoms",
    );
    // En monorepo local apunta al fuente vivo; en CI/Vercel usa el paquete npm instalado.
    const isCI = process.env.VERCEL === "1" || process.env.CI === "true";
    const uxLibLocal = path.join(__dirname, "../origen-UXLibrary/src/index.ts");
    if (!isCI && fs.existsSync(uxLibLocal)) {
      config.resolve.alias["@arcediano/ux-library"] = uxLibLocal;
    }
    return config;
  },
};

module.exports = nextConfig;
