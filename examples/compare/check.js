// Integration checks run separately from the dependency-free root tests.
import assert from 'node:assert/strict'
import { spawnSync, execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'

for (const args of [[], ['--demo', 'unknown'], ['https://example.invalid/', 'http://localhost/']])
  assert.equal(spawnSync(process.execPath, ['cli.js', ...args]).status, 2)

const server = createServer((request, response) => {
  const path = request.url
  if (path === '/redirect') return response.writeHead(302, { location: '/mock' }).end()
  if (path === '/missing') return response.writeHead(404).end()
  response.setHeader('content-type', 'text/html')
  response.end(`<!doctype html><main style="height:${path === '/long' ? 1000 : 100}px">Sample</main>`)
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port

async function check(args, status, reason) {
  if (args[0] !== '--demo') args.push('http-cases.json')
  const run = await promisify(execFile)(process.execPath, ['cli.js', ...args]).catch(error => error)
  assert.equal(run.code ?? 0, status, run.stderr)
  const report = JSON.parse(await readFile(run.stdout.trim().split('\n').at(-1), 'utf8'))
  assert.equal(report.ok, status === 0)
  assert.equal(report.results.length, args[0] === '--demo' ? 4 : 2)
  for (const result of report.results) {
    assert.equal(result.reason, reason)
    if (!reason) {
      assert.ok(result.files.diff)
      assert.equal(result.changed > 0, status === 1)
    }
  }
  console.log('Checked', ...args)
}

try {
  await check(['--demo', 'match'], 0)
  await check(['--demo', 'regression'], 1)
  await check([base + '/mock', base + '/app'], 0)
  await check([base + '/mock', base + '/long'], 1, 'size')
  await check([base + '/missing', base + '/app'], 1, 'missing-reference')
  await check([base + '/mock', base + '/redirect'], 1, 'missing-actual')
} finally {
  server.close()
}
