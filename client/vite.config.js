import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Same-origin API calls in dev; set VITE_API_URL when the API is hosted elsewhere.
    proxy: { '/api': 'http://localhost:5000' },
  },
});
