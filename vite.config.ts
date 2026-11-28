import { defineConfig } from 'vite';

// GitHub Pages 友好：使用相对 base，构建产物可放在任意子路径下静态托管。
export default defineConfig({
  base: './',
  server: {
    port: 5188,
    strictPort: true,
    host: '127.0.0.1'
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser']
        }
      }
    }
  }
});
