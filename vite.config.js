import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths, so dist/ can be served from anywhere
  build: {
    rolldownOptions: { input: ['index.html', 'trophies.html'] },
    chunkSizeWarningLimit: 6000, // the physics engine is one big file
  },
});
