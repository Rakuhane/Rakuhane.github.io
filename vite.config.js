import { defineConfig } from 'vite';

// base: './' 让构建产物使用相对路径，
// 无论部署在 https://<user>.github.io/ 还是 https://<user>.github.io/<repo>/ 都能正常工作。
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
