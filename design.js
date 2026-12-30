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
function entries(items, labels = true) {
  check(Array.isArray(items))
  distinct(items.map(item => item.id))
  if (labels) distinct(items.map(item => item.label))
  for (const { id, label } of items) {
    check(typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id) &&
      !['__proto__', 'prototype', 'constructor'].includes(id))
    if (labels) check(typeof label === 'string' && label.trim())
  }
}
function screens(item, ids) {
  if (item.screens !== undefined) {
    distinct(item.screens)
    check(item.screens.every(id => ids.includes(id)))
  }
}
function checkDate(at) {
  if (at != null) {
    check(typeof at === 'string' &&
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(at) &&
      Number.isFinite(Date.parse(at)) &&
      new Date(at.slice(0,10)).toISOString().slice(0,10) === at.slice(0,10))
  }
}
export function validateDesign({ groups, states, initial }, ids) {
  entries(groups)
  for (const group of groups) {
    screens(group, ids)
    if (group.component !== undefined) check(typeof group.component === 'string' && group.component.trim())
    entries(group.options)
    for (const option of group.options) {
      check(phases.has(option.status))
      checkDate(option.at)
      if (option.versions === undefined) {
        check(option.defaultVersion === undefined)
        continue
      }
      entries(option.versions, false)
      for (const version of option.versions) {
        check(phases.has(version.status))
        checkDate(version.at)
        if (version.snapshot != null)
          check(typeof version.snapshot === 'string' && version.snapshot.trim())
      }
      check(option.versions.some(v => v.id === option.defaultVersion &&
        (option.status === 'archived' || v.status !== 'archived')))
    }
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
// Only Studio uses compound IDs. Product adapters still receive stable option IDs.
export function pin(group, value) {
  const option = group.options.find(o => o.id === value)
  return option?.versions ? value + '@' + option.defaultVersion : value
}
export function versions(option) {
  return [...option.versions].sort((a,b) =>
    (b.at ? Date.parse(b.at) : -Infinity) - (a.at ? Date.parse(a.at) : -Infinity) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
export function versionDate(at, locale, timeZone) {
  return at ? new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone,
  }).format(new Date(at)) : 'Дата неизвестна'
}
export function resolve(group, value) {
  const id = pin(group, value)
  const [base, tag] = id.split('@')
  const option = group.options.find(o => o.id === base)
  const version = option?.versions?.find(v => v.id === tag)
  const label = (option?.label ?? base) + (tag ? ' · ' + tag : '')
  const status = option?.status === 'archived' ? 'archived' : version?.status ?? option?.status
  const known = !!option && (tag ? !!version && id === base + '@' + tag : option.status !== 'archived' && !option.versions && id === base)
  return { id, base, label, version, status, known, available: known && (!tag || !!version.snapshot) }
}
// Keep catalog order for ties and undated studies. Never reorder a shared comparison URL.
export function orderedChoices(group) {
  const baseline = pin(group, group.baseline)
  const rank = o => o.id === baseline ? 0 : o.status === 'current' ? 1 : 2
  const time = o => o.at ? Date.parse(o.at) : -Infinity
  return group.options.flatMap(option => {
    if (!option.versions) return [{ ...resolve(group, option.id), at: option.at }]
    return versions(option).map(v => ({ ...resolve(group, option.id + '@' + v.id), at: v.at }))
  }).sort((a,b) => rank(a) - rank(b) || time(b) - time(a))
}
export function selection(config, screen, values = {}) {
  return Object.fromEntries(applicable(config.groups, screen).map(g => {
    const value = values[g.id]
    return [g.id, pin(g, typeof value === 'string' && (value.includes('@') || live(g).some(o => o.id === value)) ? value : g.baseline)]
  }))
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
    const value = pin(g, values[g.id] ?? config.initial?.[g.id] ?? g.baseline)
    if (value !== (config.initial?.[g.id] ?? g.baseline)) query.set('am.v.' + g.id, value)
  }
  if (comparison) {
    const { group, options, state, width, sync } = comparison
    const item = config.groups.find(g => g.id === group)
    query.set('am.compare', [group, ...options.map(id => item ? pin(item,id) : id)].join(','))
    if (options.length === 1) query.set('am.single', '1')
    if (state) query.set('am.state', state)
    if (width) query.set('am.width', width)
    if (sync) query.set('am.sync', '1')
  }
  return next.href
}
export function readLink(url, config, screen) {
  const query = new URL(url).searchParams
  const values = Object.fromEntries(config.groups.map(g => {
    const value = query.get('am.v.' + g.id) ?? (Object.hasOwn(config.initial ?? {},g.id) ? config.initial[g.id] : undefined)
    return [g.id, pin(g, value?.includes('@') || live(g).some(o => o.id === value) ? value : g.baseline)]
  }))
  const [group, ...tokens] = (query.get('am.compare') || '').split(',')
  const item = applicable(config.groups, screen).find(g => g.id === group)
  const pinned = tokens.some(id => id.includes('@'))
  if ([...query].some(([key,value]) => key.startsWith('am.v.') && value.includes('@') &&
    !config.groups.some(g => key === 'am.v.' + g.id))) return { values, unavailable:true }
  if (!item) return pinned ? { values, unavailable:true } : { values }
  const options = tokens.map(value => pin(item, value))
  if (options.length < (query.get('am.single') === '1' ? 1 : 2) || new Set(options).size !== options.length ||
    options.some(id => !id.includes('@') && !live(item).some(o => o.id === id)))
    return pinned ? { values, unavailable:true } : { values }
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
  for (const [group, value] of pairs)
    check(resolve(config.groups.find(g => g.id === group), value).known)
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
    const selected = selection(config, screen, values)
    const snapshots = {}
    for (const group of applicable(config.groups, screen)) {
      const item = resolve(group, selected[group.id])
      if (!item.available) return false
      selected[group.id] = item.base
      if (item.version) snapshots[group.id] = { id: item.version.id, snapshot: item.version.snapshot }
    }
    const request = { screen, values: selected, comparison, state }
    if (Object.keys(snapshots).length) return win.applyDesignVersion({ ...request, versions: snapshots }) === true
    return win.applyDesign(request) === true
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

// Whitelist public metadata. Never serialize host references or arbitrary config.
export function historyGroups(config) {
  return config.groups.map(({ id, label, baseline, screens, component, options }) => ({
    id, label, baseline, screens, component, options: options.map(({ id, label, status, defaultVersion, versions }) => ({
      id, label, status, defaultVersion,
      versions: versions?.map(({ id, at, status, snapshot }) => ({ id, at, status, available: !!snapshot })),
    })),
  }))
}
