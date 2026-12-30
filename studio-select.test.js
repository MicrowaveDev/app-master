import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('packaged Studio views use StudioSelect for single selection', () => {
  const { files } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))
  for (const name of files.filter(file => file.endsWith('.jsx'))) {
    const source = readFileSync(new URL(name, import.meta.url),'utf8')
    assert.doesNotMatch(source, /<\s*select\b|createElement\s*\(\s*['"]select['"]/, name)
  }
})
