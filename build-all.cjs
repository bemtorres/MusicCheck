const { spawnSync } = require('child_process')
const path = require('path')

function runBuild(config, name) {
  console.log(`\n=== Building ${name} ===`)
  const result = spawnSync(
    path.join(__dirname, 'node_modules', '.bin', 'vite.cmd'),
    ['build', '--config', config, '--mode', 'production'],
    { stdio: 'inherit', cwd: __dirname, shell: true }
  )
  if (result.error) {
    console.error(`Failed to build ${name}:`, result.error)
    return false
  }
  if (result.status !== 0) {
    console.error(`${name} build failed with status ${result.status}`)
    return false
  }
  console.log(`${name} build completed`)
  return true
}

console.log('Starting full build...')

const success = [
  { config: 'vite.renderer.config.mts', name: 'Renderer' },
  { config: 'vite.client.config.mts', name: 'Client PWA' },
  { config: 'vite.config.mts', name: 'Electron' },
].every(({ config, name }) => runBuild(config, name))

if (success) {
  console.log('\n✅ All builds completed successfully')
  process.exit(0)
} else {
  console.error('\n❌ Some builds failed')
  process.exit(1)
}