import type { NextConfig } from "next";

const config: NextConfig = {
  // Este projeto fica dentro do repositório da Lazuli; a raiz é esta pasta.
  turbopack: { root: import.meta.dirname },
  // Usam Jimp ou carregam o Sharp dinamicamente; melhor deixar fora do bundle.
  serverExternalPackages: ["colorthief", "node-vibrant", "@vibrant/image"],
};

export default config;
