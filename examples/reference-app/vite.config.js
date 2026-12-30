import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const hash = createHash('sha256')
const require = createRequire(import.meta.url)
for (const file of readdirSync('.').sort()) {
  if (/\.(jsx?|css|html|json)$/.test(file)) hash.update(file).update(readFileSync(file))
}
for (const name of ['action', 'react', 'mock', 'review', 'studio', 'studio.css']) {
  hash.update(name).update(readFileSync(require.resolve('@microwavedev/app-master/' + name)))
}

for (const name of ['studio-state.js', 'design.js', 'design.jsx']) {
  hash.update(name).update(readFileSync(join(dirname(require.resolve('@microwavedev/app-master/studio')), name)))
}

// Enforce the production boundary on the built graph including shared chunks.
const isolateApp = {
  name: 'isolate-app',
  generateBundle(_, bundle) {
    const seen = new Set()
    const visit = chunk => {
      if (!chunk || seen.has(chunk.fileName)) return
      seen.add(chunk.fileName)
      for (const id of Object.keys(chunk.modules)) {
        if (/\/(mock\.jsx|design\.(jsx?|css)|studio(-state)?\.jsx?|text-review\.js)$/.test(id) ||
            /\/app-master\/(react|mock|review)\.js$/.test(id)) {
          this.error('Preview module in app: ' + id)
        }
      }
      for (const name of [...chunk.imports, ...chunk.dynamicImports]) visit(bundle[name])
    }
    const app = Object.values(bundle).find(x => x.facadeModuleId?.endsWith('/app.html'))
    if (!app) this.error('Missing app entry')
    visit(app)
  }
}

export default defineConfig({
  plugins: [isolateApp],
  resolve: { dedupe: ['react', 'react-dom'] },
  define: { __REVISION__: JSON.stringify(hash.digest('hex').slice(0, 12)) },
  optimizeDeps: { entries: ['mock.html', 'app.html'] },
  build: { rollupOptions: { input: ['index.html', 'mock.html', 'app.html'] } }
})
