import { approval, invalidate, readMarks, readFeedback, serialize, maxBytes } from './studio-state.js'

export const phases = new Map([
  ['current', 'Текущий'], ['proposed', 'Предложен'], ['chosen', 'Выбран'],
  ['implemented', 'Реализован'], ['archived', 'Архив'],
])
export const sizes = [0, 320, 390, 768, 1280]

function check(ok) {
  if (!ok) throw new TypeError('Invalid design variants')
}
function distinct(values) {
  check(Array.isArray(values) && values.length && new Set(values).size === values.length)
}
function entries(items) {
  check(Array.isArray(items))
  distinct(items.map(item => item.id))
  distinct(items.map(item => item.label))
  for (const { id, label } of items) {
    check(typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id) &&
      !['__proto__', 'prototype', 'constructor'].includes(id))
    check(typeof label === 'string' && label.trim())
  }
}
function screens(item, ids) {
  if (item.screens !== undefined) {
    distinct(item.screens)
    check(item.screens.every(id => ids.includes(id)))
  }
}
export function validateDesign({ groups, states, initial }, ids) {
  entries(groups)
  for (const group of groups) {
    screens(group, ids)
    if (group.component !== undefined) check(typeof group.component === 'string' && group.component.trim())
    entries(group.options)
    for (const option of group.options) check(phases.has(option.status))
    check(live(group).length >= 1 && live(group).some(o => o.id === group.baseline))
  }
  if (initial !== undefined) {
    check(initial && typeof initial === 'object' && !Array.isArray(initial))
    for (const [id, value] of Object.entries(initial))
      check(groups.some(g => g.id === id && live(g).some(o => o.id === value)))
  }
  if (states !== undefined) {
    entries(states)
    for (const state of states) screens(state, ids)
  }
}
export const live = group => group.options.filter(o => o.status !== 'archived')
export const applicable = (items = [], screen) => items.filter(g => !g.screens || g.screens.includes(screen))
export function selection(config, screen, values = {}) {
  return Object.fromEntries(applicable(config.groups, screen).map(g =>
    [g.id, live(g).some(o => o.id === values[g.id]) ? values[g.id] : g.baseline]))
}
export function scope(config, screen, values) {
  if (!config) return screen
  return JSON.stringify([screen, Object.entries(selection(config, screen, values)).sort(([a],[b]) => a < b ? -1 : 1)])
}

export function link(url, config, values, comparison) {
  const next = new URL(url)
  const query = next.searchParams
  for (const key of [...query.keys()]) if (key.startsWith('am.')) query.delete(key)
  for (const g of config.groups) {
    if (values[g.id] && values[g.id] !== (config.initial?.[g.id] ?? g.baseline)) query.set('am.v.' + g.id, values[g.id])
  }
  if (comparison) {
    const { group, options, state, width, sync } = comparison
    query.set('am.compare', [group, ...options].join(','))
    if (state) query.set('am.state', state)
    if (width) query.set('am.width', width)
    if (sync) query.set('am.sync', '1')
  }
  return next.href
}
export function readLink(url, config, screen) {
  const query = new URL(url).searchParams
  const values = Object.fromEntries(config.groups.map(g => {
    const value = query.get('am.v.' + g.id) ?? config.initial?.[g.id]
    return [g.id, live(g).some(o => o.id === value) ? value : g.baseline]
  }))
  const [group, ...options] = (query.get('am.compare') || '').split(',')
  const item = applicable(config.groups, screen).find(g => g.id === group)
  if (!item || options.length < 2 || new Set(options).size !== options.length ||
    options.some(id => !live(item).some(o => o.id === id))) return { values }
  const state = query.get('am.state')
  const width = Number(query.get('am.width'))
  return { values, comparison: { group, options,
    state: applicable(config.states, screen).some(s => s.id === state) ? state : '',
    width: sizes.includes(width) ? width : 0, sync: query.get('am.sync') === '1' } }
}

// Keep portable decisions informational. Only the feedback is ever restored.
export function designFile(project, revision, data) {
  const feedback = JSON.parse(serialize(project, data).file)
  const file = JSON.stringify({ version: 3, project, revision, feedback })
  if (new TextEncoder().encode(file).length > maxBytes) throw new RangeError()
  return file
}
export function readDesign(text, project, revision, config, ids) {
  check(new TextEncoder().encode(text).length <= maxBytes)
  const file = JSON.parse(text)
  check(file.version === 3 && file.project === project && file.revision === revision)
  const keys = Object.keys(file.feedback.screens)
  for (const key of keys) {
    validateKey(key, config, ids)
  }
  return readFeedback(JSON.stringify(file.feedback), { project, ids: keys })
}

function validateKey(key, config, ids) {
  const [screen, pairs] = JSON.parse(key)
  check(ids.includes(screen) && scope(config, screen, Object.fromEntries(pairs)) === key)
  return screen
}

export function readDecisions(raw, config, ids) {
  const marks = readMarks(raw)
  if (!config) return marks
  for (const [slot, mark] of Object.entries(marks)) {
    if (!slot.startsWith('choice:')) {
      validateKey(slot, config, ids)
      continue
    }
    check(Array.isArray(mark.events) && mark.events.length)
    for (const event of mark.events) {
      check(choiceKey(validateKey(event.key, config, ids)) === slot)
      check(typeof event.at === 'string' && typeof event.revoke === 'boolean' && event.revision === mark.revision)
    }
    const last = mark.events.at(-1)
    check(last.key === mark.key && last.revoke === mark.revoke)
  }
  return marks
}

export function applyDesign(win, config, screen, values, comparison = false, state = '') {
  try {
    return win.applyDesign({ screen, values: selection(config, screen, values), comparison, state }) === true
  } catch {
    return false
  }
}

// One winning combination per screen. Keep the event log separate from
// screen sign-off, even when both refer to the same feedback snapshot.
export const choiceKey = screen => 'choice:' + screen

export function recordChoice(previous, key, revision, feedback, revoke = false) {
  const [screen] = JSON.parse(key)
  const slot = choiceKey(screen)
  const event = { key, revision, revoke, at: new Date().toISOString() }
  return { ...previous, [slot]: {
    ...approval(revision, feedback), key, revoke,
    events: [...(previous[slot]?.events ?? []), event],
  } }
}

export function chosen(mark, key, revision, feedback) {
  return !!mark && !mark.revoke && mark.key === key && mark.revision === revision &&
    mark.snapshot === approval(revision, feedback).snapshot
}

export function invalidateDesign(previous, key) {
  const result = invalidate(previous, key)
  for (const [id, mark] of Object.entries(previous)) {
    if (!id.startsWith('choice:')) continue
    if (key === undefined || mark.key === key) result[id] = { ...mark, snapshot: undefined }
  }
  return result
}
