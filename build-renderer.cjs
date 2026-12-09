const { build } = require('vite')
const path = require('path')

async function buildRenderer() {
  try {
    console.log('Starting renderer build...')
    const result = await build({
      configFile: false,
      root: __dirname,
      plugins: [
        require('@vitejs/plugin-react')(),
        require('@tailwindcss/vite')(),
      ],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, 'src'),
          '@shared': path.resolve(__dirname, 'shared'),
        },
      },
      build: {
        outDir: 'dist',
        emptyOutDir: true,
        target: 'chrome130',
        rollupOptions: {
          input: {
            main: path.resolve(__dirname, 'index.html'),
          },
        },
      },
    })
    console.log('Renderer build completed:', result)
  } catch (error) {
    console.error('Renderer build failed:', error)
    process.exit(1)
  }
}

buildRenderer()