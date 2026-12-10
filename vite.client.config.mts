import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Cliente PWA que se sirve en http://<ip>:<puerto>/lan/client/.
// `root` en src/client hace que el index.html quede en dist-client/index.html
// y los assets en dist-client/assets, justo lo que monta express.
export default defineConfig(({ command }) => ({
  root: path.resolve(import.meta.dirname, 'src/client'),
  base: '/lan/client/',
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@shared': path.resolve(import.meta.dirname, 'shared'),
    },
  },
  publicDir: path.resolve(import.meta.dirname, 'src/client/public'),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist-client'),
    emptyOutDir: true,
    target: 'chrome130',
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'src/client/index.html'),
      },
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
}))
