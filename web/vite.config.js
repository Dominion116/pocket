import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pages } from './scripts/pages.mjs';

export default defineConfig({
  appType: 'mpa',
  plugins: [react()],
  build: { rollupOptions: { input: pages.map((p) => p.file) } },
});
