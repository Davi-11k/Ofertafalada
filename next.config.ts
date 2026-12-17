import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O vídeo é gerado no navegador do cliente; o servidor só lê o folheto,
  // gera a voz e guarda metadados. Nada pesado roda aqui.
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
