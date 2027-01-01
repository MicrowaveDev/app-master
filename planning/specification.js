import { lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { check, fields, filled, readJson, slug } from './plan.js'

function directory(path) {
  filled(path, 'directory')
  check(path === '.' || path.split('/').every(p => /^[\w.-]+$/.test(p) && p !== '.' && p !== '..' &&
    p.toLowerCase() !== '.git'), 'Invalid directory ' + path)
}

function local(root) {
  const stat = path => {
    let current = resolve(root)
    let info
    for (const part of path.split('/')) {
      current = join(current, part)
      info = lstatSync(current, { throwIfNoEntry: false })
      check(!info?.isSymbolicLink(), 'Symlink ' + path)
      if (!info) break
    }
    return info
  }
  return {
    entries(path, optional) {
      const info = stat(path)
      if (!info && optional) return []
      check(info?.isDirectory(), 'Expected directory ' + path)
      return readdirSync(join(root, path)).sort()
    },
    read(path, optional) {
      const info = stat(path)
      if (!info && optional) return null
      check(info?.isFile(), 'Expected file ' + path)
      const value = readJson(join(root, path))
      check(value, 'Invalid JSON document ' + path)
      return value
    }
  }
}

export function listModules(root = '.', source = local(root), optional = false) {
  const data = source.read('modules.json', optional)
  if (data === null) return []
  fields(data, 'version modules', 'registry')
  check(data.version === 1 && Array.isArray(data.modules), 'Expected modules version 1')
  const seen = new Set()
  return data.modules.map(row => {
    fields(row, Object.hasOwn(row, 'specs') ? 'id path specs' : 'id path', 'module')
    const { id, path, specs = 'specs' } = row
    check(typeof id === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(id), 'Invalid module ID')
    directory(path)
    directory(specs)
    const folder = join(path, specs).replaceAll('\\', '/')
    for (const key of ['id:' + id, 'path:' + path, 'folder:' + folder]) {
      check(!seen.has(key.toLowerCase()), 'Duplicate ' + key)
      seen.add(key.toLowerCase())
    }
    source.entries(path)
    source.entries(folder, true)
    return { id, path, specs, folder }
  })
}

export function discoverModules(root = '.') {
  const paths = []
  function scan(path) {
    const entries = readdirSync(join(root, path), { withFileTypes: true })
    if (entries.some(e => e.isDirectory() && e.name === 'specs' || e.isFile() && e.name === 'package.json')) paths.push(path)
    for (const e of entries) {
      if (e.isDirectory() && !e.name.startsWith('.') && !['node_modules','specs','dist','build'].includes(e.name))
        scan(join(path, e.name))
    }
  }
  scan('.')
  return paths.sort()
}

const states = ['proposed','accepted','rejected','superseded']

export function loadSpecifications(root = '.', { source = local(root), optional = false } = {}) {
  const records = new Map()
  for (const { id, folder } of listModules(root, source, optional)) {
    for (const name of source.entries(folder, true).filter(name => name.endsWith('.json'))) {
      const file = folder === '.' ? name : folder + '/' + name
      const doc = source.read(file)
      const decisions = name === 'decisions.json'
      fields(doc, decisions ? 'version decisions' : 'version id title status requirements', file)
      const rows = decisions ? doc.decisions : doc.requirements
      check(doc.version === 1 && Array.isArray(rows), 'Invalid collection ' + file)
      if (!decisions) {
        filled(doc.title, file)
        check(states.includes(doc.status), 'Invalid status ' + file)
        check(typeof doc.id === 'string' && slug.test(doc.id) && name === doc.id + '.json' && rows.length, 'Invalid spec ' + file)
      }
      for (const row of rows) {
        const keys = decisions ? 'id text status rationale' : 'id text check'
        fields(row, keys + (Object.hasOwn(row, 'links') ? ' links' : '') + (decisions && Object.hasOwn(row, 'supersedes') ? ' supersedes' : ''), file)
        for (const key of keys.split(' ')) filled(row[key], file + ' ' + key)
        const ref = id + '/' + (decisions ? 'decisions' : doc.id) + '/' + row.id
        check((decisions ? /^D[1-9]\d*$/ : /^R[1-9]\d*$/).test(row.id) && !records.has(ref), 'Invalid or duplicate ' + ref)
        if (decisions) check(states.includes(row.status), 'Invalid status ' + ref)
        const { links = [] } = row
        check(Array.isArray(links) && new Set(links).size === links.length && !links.includes(ref), 'Invalid links ' + ref)
        records.set(ref, { ref, file, title: doc.title ?? 'Decisions', status: doc.status, ...row, links })
      }
    }
  }
  for (const row of records.values()) for (const link of row.links) check(records.has(link), 'Unknown link ' + link)
  for (const row of records.values()) {
    const seen = new Set([row.ref])
    for (let ref = row.supersedes; ref !== undefined; ref = records.get(ref).supersedes) {
      const prior = records.get(ref)
      check(!seen.has(ref) && prior?.rationale && prior.status === 'superseded', 'Invalid supersession ' + ref)
      seen.add(ref)
    }
  }
  return records
}

export function context(records, ref) {
  check(records.has(ref), 'Unknown reference ' + ref)
  const row = records.get(ref)
  return { ...row, related: row.links.map(id => records.get(id)) }
}

export function searchSpecifications(records, query) {
  filled(query, 'query')
  return [...records.values()].filter(row => Object.values(row).some(value =>
    String(value).toLowerCase().includes(query.trim().toLowerCase())))
}

export function createSpec(key, root = '.') {
  const [id, spec, ...extra] = key.split('/')
  const module = listModules(root).find(m => m.id === id)
  check(module && spec && slug.test(spec) && spec !== 'decisions' && !extra.length, 'Expected module/spec')
  const file = join(root, module.folder, spec + '.json')
  mkdirSync(join(root, module.folder), { recursive: true })
  const draft = { version: 1, id: spec, status: 'proposed', title: '{{Title}}', requirements: [{ id: 'R1', text: '{{Behavior}}', check: '{{Outcome}}' }] }
  writeFileSync(file, JSON.stringify(draft, null, 2) + '\n', { flag: 'wx' })
  return file
}
