import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { rolldownOptions: { input: { main: 'index.html', shared: 'shared.html' } } },
  server: {
    // Fejlesztés közben a /api kezdetű kéréseket a Vite továbbítja a
    // backendnek, így a böngésző szemszögéből minden egy címről jön.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
