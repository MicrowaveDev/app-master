import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const cli = resolve(import.meta.dirname, 'planning/cli.js')
const options = { cwd: resolve(import.meta.dirname, 'playbooks'), encoding: 'utf8' }
const topics = {
  settings: [/saved and effective settings/, /saved and effective settings/],
  navigation: [/Keep navigation predictable/, /Compare equivalent destinations/],
  forms: [/Multi-step forms/, /Test interruptions and draft loss/],
  help: [/Exercise contextual help/, /Escape dismisses help first/],
  layout: [/First viewport test/, /Test the gain from compression/],
  mocks: [/createMockReact/, /Review an interactive mock/]
}

for (const [topic, [context, review]] of Object.entries(topics)) {
  test(`UI guidance for ${topic} uses short, complete playbook sections`, () => {
    for (const action of ['context', 'review']) {
      const args = [cli, 'ui', action, topic]
      const text = execFileSync(process.execPath, args, options)
      assert.ok(Buffer.byteLength(text) <= 4096)
      const sections = JSON.parse(execFileSync(process.execPath, [...args, '--json'], options))
      for (const { source, heading, body } of sections) {
        const document = readFileSync(resolve(import.meta.dirname, source), 'utf8').replaceAll('\r\n', '\n')
        assert.ok(body.trim())
        assert.ok(document.includes(` ${heading}\n\n${body.replaceAll('\r\n', '\n')}`))
        assert.ok(text.includes(body))
      }
      assert.match(text, action === 'context' ? context : review)
      assert.match(text, /first use.*return with saved/)
      assert.match(text, /explicit gap/)
      if (action === 'context') {
        assert.match(text, /Check local product decisions/)
        assert.match(text, /first impressions before revealing/)
      } else {
        assert.match(text, /^## Second pass and handoff/)
        assert.match(text, /unaided first impressions/)
        assert.match(text, /actual observation with evidence/)
      }
      assert.match(text, action === 'context' ? /#decide-component-reuse/ : /#check-component-reuse/)
      if (topic === 'mocks') assert.match(text, /#inspect-controls-while-they-are-open/)
      if (topic === 'mocks' && action === 'review') {
        assert.match(text, /whole-row hover.*pressed.*keyboard focus.*selection/)
        assert.match(text, /Switch role or revoke access/)
      }
      if (['settings', 'help'].includes(topic)) {
        assert.match(text, /close help and cover explanatory paragraphs/)
        assert.match(text, /first action attempted/)
      }
    }
  })
}

test('UI usage rejects missing, unknown or excess input before reading a guide', () => {
  for (const args of [[], ['context'], ['review', ''], ['context', 'constructor'],
    ['review', '../README.md'], ['other', 'help'], ['context', 'help', 'forms'],
    ['review', 'layout', '--base', 'main']]) {
    const result = spawnSync(process.execPath, [cli, 'ui', ...args], options)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /app-master ui context\|review <topic>.*settings.*mocks/)
  }
})
