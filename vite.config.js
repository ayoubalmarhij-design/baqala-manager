import { defineConfig } from 'vite';

const allowedHosts = (process.env.ALLOWED_HOSTS || '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT) || 3000,
    strictPort: true,
    allowedHosts: allowedHosts.length ? allowedHosts : undefined,
  },
  build: {
    outDir: 'dist',
  },
});
