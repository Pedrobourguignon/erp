/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Os pacotes do workspace são publicados como TypeScript cru (main aponta para src/index.ts).
  // Sem isto só dá para usá-los em `import type`; qualquer valor em runtime quebra o build.
  transpilePackages: ["@erp/constants", "@erp/shared-types", "@erp/validators"],
  // `images.domains` está obsoleto no Next 15. Sem `protocol` nem `port`, cada padrão
  // aceita qualquer um, como o `domains` fazia.
  images: {
    remotePatterns: [{ hostname: "localhost" }, { hostname: "api.erp.local" }],
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
  },
};

module.exports = nextConfig;
