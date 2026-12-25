import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // demo build is switched on here (also automatically on Netlify), so no hidden .env.demo file is needed
  define: { 'import.meta.env.VITE_DEMO': JSON.stringify((mode === 'demo' || process.env.NETLIFY === 'true') ? '1' : '') },
  server: { proxy: { '/api': 'http://localhost:4000', '/img': 'http://localhost:4000' } }
}));
