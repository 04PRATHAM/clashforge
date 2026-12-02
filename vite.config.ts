import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static deployment safe: relative base path works on GitHub Pages subpaths and itch.io HTML5 ZIPs.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
