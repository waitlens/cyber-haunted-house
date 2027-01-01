// Single-command isolated Vite + Chrome runner. No working dev server or persistent browser profile required.
import { createServer } from 'vite'
const suite = process.argv[2] ?? 'all'
const server = await createServer({
  base: process.env.TEST_BASE ?? '/',
  server: { host: '127.0.0.1', port: 5210, strictPort: false, hmr: false },
  logLevel: 'error',
})
await server.listen()
try {
  process.env.GAME_URL = server.resolvedUrls.local[0]
  process.argv.splice(2, 1)
  if (['audio', 'all'].includes(suite)) await import('../tests/audio.mjs')
  if (['party', 'all'].includes(suite)) await import('../tests/party.mjs')
  if (['haunt', 'all'].includes(suite)) await import('../tests/haunting.mjs')
  if (['editor', 'all'].includes(suite)) await import('../tests/editor.mjs')
  if (['play', 'all'].includes(suite)) await import('../tests/playthrough.mjs')
  if (suite === 'quick') await import('./quick.mjs')
  if (suite === 'menu') await import('./menu.mjs')
  if (suite === 'view') await import('./view.mjs')
  if (suite === 'bench') await import('./bench.mjs')
  if (suite === 'motion') await import('./motion.mjs')
} finally {
  await server.close()
}
