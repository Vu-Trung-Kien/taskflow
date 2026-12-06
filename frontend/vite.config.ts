import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': 'http://localhost:3000',
      '/projects': {
        target: 'http://localhost:3000',
        // Project pages and API requests share the same path in development.
        bypass(request) {
          if (request.method === 'GET' && request.headers.accept?.includes('text/html')) {
            return '/index.html';
          }
        },
      },
      '/notifications': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
      '/version': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
});
