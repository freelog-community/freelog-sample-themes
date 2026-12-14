import { fileURLToPath } from 'node:url';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

const local = {
  host: '127.0.0.1',
  strictPort: true,
  cors: { origin: /^https:\/\/(?:[a-z0-9-]+\.)*(?:devfreelog\.com|freelog\.com|freelog\.cn)$/i },
};

export default defineConfig({
  root: fileURLToPath(new URL('./src/', import.meta.url)),
  base: './',
  publicDir: false,
  plugins: [basicSsl()],
  server: { ...local, port: 8428 },
  preview: { ...local, port: 8429 },
  build: {
    outDir: fileURLToPath(new URL('./dist/', import.meta.url)),
    emptyOutDir: true,
  },
});
