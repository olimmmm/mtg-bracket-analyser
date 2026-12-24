import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { mtgAnalyzerApiPlugin } from './src/adapters/vite-api-plugin.ts';

export default defineConfig({
  plugins: [react(), mtgAnalyzerApiPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    chunkSizeWarningLimit: 5000,
  },
});
