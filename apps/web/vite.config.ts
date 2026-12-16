import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The API runs separately in development; in production it serves this
    // build itself, so requests are always same-origin.
    proxy: { '/api': 'http://127.0.0.1:3000' }
  }
});
