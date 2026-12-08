import path from 'node:path'
import { defineConfig } from 'vite'

// Compila la prueba de humo del Main a CommonJS para ejecutarla con Node.
// `better-sqlite3` es un addon nativo y debe resolverse desde node_modules.
export default defineConfig({
  build: {
    ssr: path.resolve(import.meta.dirname, 'smoke.ts'),
    outDir: 'dist-smoke',
    emptyOutDir: true,
    minify: false,
    target: 'node22',
    rolldownOptions: {
      external: ['better-sqlite3'],
      output: {
        format: 'cjs',
        entryFileNames: 'smoke.cjs',
      },
    },
  },
})
