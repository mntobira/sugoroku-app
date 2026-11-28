import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Client (React SPA) build. The Cloudflare Worker (Hono API) is bundled
// separately by scripts/build-worker.mjs into dist/_worker.js.
export default defineConfig({
  root: 'src/client',
  publicDir: '../../public',
  plugins: [react()],
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
})
