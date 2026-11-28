import { defineConfig } from 'vite';

// GitHub Pages 友好：使用相对 base，构建产物可放在任意子路径下静态托管。
export default defineConfig({
  base: './',
  server: {
    port: 5188,
    strictPort: true,
    // 监听所有网卡：手机可通过 http://<局域网IP>:5188 访问试玩
    host: '0.0.0.0',
    watch: {
      ignored: ['**/.temp/**', '**/dist/**']
    }
  },
  preview: {
    port: 5189,
    strictPort: true,
    host: '0.0.0.0'
  },
  build: {
    // 兼容部分内置浏览器 / 旧 WebView：避免可选链等新语法直接解析失败
    target: 'es2017',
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
