import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

const proxy = {
  "/v1": {
    target: "http://127.0.0.1:18700",
    changeOrigin: false,
  },
  "/timing-live": {
    target: "http://127.0.0.1:4000",
    rewrite: (path: string) => path.replace(/^\/timing-live/, ""),
  },
  "/timing-api": {
    target: "http://127.0.0.1:4010",
    rewrite: (path: string) => path.replace(/^\/timing-api/, ""),
  },
  "/f1-static": {
    target: "https://livetiming.formula1.com",
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(/^\/f1-static/, "/static"),
  },
};

export default defineConfig({
  plugins: [
    {
      name: "public-asset-urls",
      enforce: "pre",
      resolveId(id) {
        if (id.startsWith("public/")) return `/${id.slice("public/".length)}?url`;
        return null;
      },
    },
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": src,
    },
  },
  server: {
    port: 18701,
    host: "127.0.0.1",
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    },
    proxy,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  preview: {
    port: 18701,
    host: "127.0.0.1",
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    },
    proxy,
  },
});
