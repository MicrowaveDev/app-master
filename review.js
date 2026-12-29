// Tuple groups preserve display order. An empty registry is normal during startup.
export function screenIndex(groups) {
  const titles = Object.create(null)
  const ids = []
  for (const [, entries] of groups) {
    for (const [id, title] of Object.entries(entries)) {
      if (!safe(id) || Object.hasOwn(titles, id) || typeof title !== 'string')
        throw new TypeError('Invalid or duplicate screen')
      titles[id] = title
      ids.push(id)
    }
  }
  return { titles, ids }
}

export function stepScreen(ids, current, delta) {
  const i = ids.indexOf(current)
  if (i < 0) return ids[0]
  return ids[((i + delta) % ids.length + ids.length) % ids.length]
}

function safe(key) {
  return key && !['__proto__', 'prototype', 'constructor'].includes(key)
}

function record(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new TypeError('Expected an object')
  return value
}

// Validate the complete payload before replacing local work. No persistence here.
export function parseFeedback(text, { project, version, ids, maxBytes = 500000 }) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > maxBytes)
    throw new TypeError('Invalid feedback size')
  const input = record(JSON.parse(text))
  if (!project || version == null || input.project !== project || input.version !== version)
    throw new TypeError('Unexpected feedback format')
  const known = new Set(ids.map(String))
  const result = Object.create(null)
  for (const [id, item] of Object.entries(record(input.screens))) {
    const { note = '', changes = {} } = record(item)
    if (!known.has(id) || !safe(id) || typeof note !== 'string' || note.length > 3000)
      throw new TypeError('Invalid screen or note')
    for (const [key, value] of Object.entries(record(changes))) {
      if (!safe(key) || typeof value !== 'string' || value.length > 400)
        throw new TypeError('Invalid replacement')
    }
    result[id] = { note, changes }
  }
  return result
}

// A filter is only a projection. Feedback and deep links always use screenIndex.
export function screenFilters(ids, filters = []) {
  if (!ids.length || !filters.length) return []
  const labels = new Set(['Все'])
  function option(item, seen) {
    if (!item.label?.trim() || seen.has(item.label)) throw new TypeError('Invalid filter label')
    seen.add(item.label)
    if (!Array.isArray(item.ids) || !item.ids.length || item.ids.some(id => !ids.includes(id)))
      throw new TypeError('Unknown or empty screen filter')
    return { label: item.label, ids: ids.filter(id => item.ids.includes(id)) }
  }
  return filters.map(item => {
    if (!item.variants) return option(item, labels)
    const names = new Set()
    const variants = item.variants.map(value => option(value, names))
    return { ...option({ label: item.label, ids: variants.flatMap(v => v.ids) }, labels), variants }
  })
}
