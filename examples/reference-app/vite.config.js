import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const hash = createHash('sha256')
const core = readdirSync('../..').filter(name => /^(action|react|mock|review|studio|studio-state)\.(js|jsx|css)$/.test(name))
for (const file of [...readdirSync('.'), ...core.map(name => '../../' + name)].sort()) {
  if (/\.(jsx?|css|html|json)$/.test(file)) hash.update(file).update(readFileSync(file))
}

export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  define: { __REVISION__: JSON.stringify(hash.digest('hex').slice(0, 12)) },
  optimizeDeps: { entries: ['mock.html', 'app.html'] },
  build: { rollupOptions: { input: ['index.html', 'mock.html', 'app.html'] } }
})
