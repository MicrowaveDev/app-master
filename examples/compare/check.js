// Integration checks run separately from the dependency-free root tests.
import assert from 'node:assert/strict'
import { spawnSync, execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises'
import { promisify } from 'node:util'

import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { comparePair, showPair } from './pair.js'

for (const args of [[], ['--demo', 'unknown'], ['https://example.invalid/', 'http://localhost/']])
  assert.equal(spawnSync(process.execPath, ['cli.js', ...args]).status, 2)

const server = createServer((request, response) => {
  const path = request.url
  if (path === '/redirect') return response.writeHead(302, { location: '/mock' }).end()
  if (path === '/missing') return response.writeHead(404).end()
  response.setHeader('content-type', 'text/html')
  if (path.startsWith('/error')) return response.end('<!doctype html><main>Error</main><script>throw Error("page-secret")</script>')
  response.end(`<!doctype html><main style="height:${path === '/long' ? 1000 : 100}px">Sample</main>`)
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port

const scratch = await mkdtemp(join(tmpdir(), 'pair-check-'))
async function run(args, status) {
  const run = await promisify(execFile)(process.execPath, ['cli.js', ...args], {
    env: { ...process.env, TMPDIR: scratch }
  }).catch(error => error)
  assert.equal(run.code ?? 0, status, run.stderr)
  assert.doesNotMatch(run.stdout + run.stderr, /wildflowers|private-query|page-secret/)
  assert.equal(run.stdout.trim().split('\n').length, 1)
  const report = JSON.parse(run.stdout)
  assert.equal(report.ok, status === 0)
  return report
}

async function check(args, status, reason) {
  if (args[0] !== '--demo') args.push('http-cases.json')
  const report = await run(args, status)
  assert.equal(report.results.length, args[0] === '--demo' ? 4 : 2)
  for (const result of report.results) {
    assert.equal(result.reason, reason)
    if (!reason) assert.equal(result.changed > 0, status === 1)
    if (reason?.startsWith('missing')) assert.ok(Object.values(result.errors).includes('capture-failed'))
  }
}

try {
  for (let i = 0; i < 2; i++) await check(['--demo', 'match'], 0)
  await check(['--demo', 'regression'], 1)
  await check([base + '/mock', base + '/app'], 0)
  await check([base + '/mock', base + '/long'], 1, 'size')
  await check([base + '/missing', base + '/app'], 1, 'missing-reference')
  await check([base + '/mock', base + '/redirect'], 1, 'missing-actual')
  await check([base + '/error?private-query', base + '/app'], 1, 'missing-reference')
  await run(['--demo', 'match', '--review'], 2)
  await run(['--demo', 'match', '--pair', 'unknown'], 2)
  assert.deepEqual(await readdir(scratch), [])
  const directory = join(scratch, 'selected')
  const args = ['--demo', 'regression', '--pair', 'read@390x844', '--export', directory]
  await run([...args.slice(0, -1), '--review'], 2)
  await run([...args.slice(0, -1), '-x'], 2)
  const { results } = await run(args, 1)
  assert.equal(results.length, 1)
  assert.equal(results[0].id, args[3])
  assert.deepEqual((await readdir(directory)).sort(), ['actual.png', 'diff.png', 'reference.png'])
  const reference = await readFile(join(directory, 'reference.png'))
  const actual = await readFile(join(directory, 'actual.png'))
  assert.equal((await run([...args.slice(0, 1), 'match', ...args.slice(2)], 2)).reason, 'destination-exists')
  assert.deepEqual(await readFile(join(directory, 'actual.png')), actual)
  assert.equal((await comparePair(reference, Buffer.from('broken'))).reason, 'invalid-actual')
  // The lexical destination exists. An OS traversal through the link would
  // create a different directory and then write into the existing one.
  await mkdir(join(scratch, 'nested', 'target'), { recursive: true })
  await symlink(join(scratch, 'nested', 'target'), join(scratch, 'link'))
  await mkdir(join(scratch, 'existing'))
  await assert.rejects(comparePair(reference, actual, { directory: scratch + '/link/../existing' }), { code: 'EEXIST' })
  assert.deepEqual(await readdir(join(scratch, 'existing')), [])
  assert.deepEqual(await readdir(join(scratch, 'nested')), ['target'])
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ offline: true })
    await showPair(page, reference, actual, results[0])
    assert.match(await page.innerText('body'), /A · Reference.*B · Actual/s)
    assert.deepEqual(await page.locator('img').evaluateAll(nodes => nodes.map(n => n.width)), [390, 390])
    await Promise.all([page.waitForEvent('close'), page.keyboard.press('Escape')])
  } finally { await browser.close() }
  console.log('Checked captures, summaries, export and review')
} finally {
  server.close()
  await rm(scratch, { recursive: true })
}
