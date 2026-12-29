import { preview } from 'vite'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
try {
  const base = server.resolvedUrls.local[0]
  const { stdout } = await promisify(execFile)(process.execPath, [
    'cli.js', base + 'mock.html', base + 'app.html', 'reader-cases.json'
  ], { cwd: new URL('../compare/', import.meta.url) })
  console.log(stdout.trim())
} finally {
  await server.close()
}
