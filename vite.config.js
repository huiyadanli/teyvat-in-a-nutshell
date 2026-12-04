import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' → the built site works from any sub-path (e.g. https://host/some/dir/)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('@react-three') || id.includes('postprocessing')) return 'r3f';
        }
      }
    }
  }
});
