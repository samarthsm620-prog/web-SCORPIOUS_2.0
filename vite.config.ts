import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Dev-server scripts hardcoded in index.html get bundled into production and crash
// the entry module (`__DEFINES__ is not defined`), so fail the build instead.
function rejectDevScripts(): Plugin {
  return {
    name: 'reject-dev-scripts',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (/\/@vite\/client|\/@react-refresh/.test(html)) {
          throw new Error('index.html must not reference /@vite/client or /@react-refresh');
        }
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), rejectDevScripts()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    // The deferred Three.js runtime is 742 kB uncompressed and about 187 kB gzipped.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) return 'react-vendor';
          if (id.includes('/node_modules/three/')) return 'three';
          if (id.includes('/node_modules/gsap/')) return 'gsap';
        },
      },
    },
  },
});
