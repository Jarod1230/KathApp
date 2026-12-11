import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The repository keeps one .env at its root (see .env.example). Without
  // this, Vite looks in apps/web and never sees the VITE_* values there.
  envDir: fileURLToPath(new URL('../..', import.meta.url)),
  server: {
    port: 5173,
  },
});
