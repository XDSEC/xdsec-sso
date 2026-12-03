import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { msw } from "msw/vite";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ command, mode }) => {
  // 读取 web/ 下的 .env*（含 .env.local），兼容终端直接注入的环境变量
  const env = loadEnv(mode, import.meta.dirname, "");
  const apiProxyTarget =
    env.VITE_API_PROXY_TARGET ||
    process.env.VITE_API_PROXY_TARGET ||
    "http://127.0.0.1:7097";

  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(command === "serve" ? [msw({ mode: "worker-only" })] : []),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    server: {
      // 固定监听 127.0.0.1:5173，与 deploy/nginx.dev/sso.conf 的反向代理目标保持一致
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
    },
  };
});
