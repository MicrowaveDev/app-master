import test from 'node:test'
import assert from 'node:assert/strict'
import { orderedChoices, historyGroups, pin, resolve, versions, versionDate, readDecisions, chosen, choiceKey, invalidateDesign, recordChoice, applyDesign, designFile, link, readDesign, readLink, scope, selection, validateDesign } from './design.js'
import { approval, invalidate, status } from './studio-state.js'

const ids = ['viewer', 'editor']
const layout = { id: 'layout', label: 'Layout', baseline: 'a', options: [
  { id: 'a', label: 'A', status: 'current' },
  { id: 'b', label: 'B', status: 'proposed' },
  { id: 'c', label: 'C', status: 'archived' },
] }
const field = { ...layout, id: 'field', label: 'Field', component: 'Rating', screens: ['editor'] }
const config = { groups: [layout, field], states: [{ id: 'open', label: 'Open', screens: ['editor'] }] }
const url = 'http://localhost/?role=demo#editor'
const values = { layout: 'b', field: 'a' }

test('stable scopes, active baseline, screens and lifecycle are validated', () => {
  validateDesign(config, ids)
  for (const patch of [
    { id: 'layout' }, { id: '__proto__' }, { component: '' }, { baseline: 'c' }, { label: ' ' },
    { screens: ['missing'] }, { screens: [] }, { options: [] }, { options: [...layout.options, layout.options[0]] },
    { options: [{ id: 'a', label: 'A', status: 'approved' }] },
  ]) assert.throws(() => validateDesign({ groups: [layout, { ...field, ...patch }] }, ids))
  assert.throws(() => validateDesign({ ...config, states: [config.states[0], config.states[0]] }, ids))
  assert.equal(scope(undefined, 'viewer', values), 'viewer')
  assert.deepEqual(selection(config, 'viewer', values), { layout: 'b' })
  assert.equal(scope(config, 'viewer', values), scope(config, 'viewer', { ...values, field: 'b' }))
  assert.notEqual(scope(config, 'editor', values), scope(config, 'editor', { ...values, field: 'b' }))
})

test('links keep independent groups, unrelated flags and compatible fixtures', () => {
  const comparison = { group: 'field', options: ['a','b'], state: 'open', width: 390, sync: true }
  const href = link(url, config, values, comparison)
  assert.equal(new URL(href).searchParams.get('role'), 'demo')
  assert.equal(new URL(href).hash, '#editor')
  assert.deepEqual(readLink(href, config, 'editor'), { values, comparison })
  assert.deepEqual(readLink(href, config, 'viewer'), { values })
  for (const options of [['a','a'], ['a','c'], ['b','missing']])
    assert.equal(readLink(link(url, config, values, { ...comparison, options }), config, 'editor').comparison, undefined)
  const bad = link(url, config, { layout: 'c' }, { ...comparison, width: 9999, state: 'x' })
  assert.deepEqual(readLink(bad, config, 'editor'), {
    values: { layout: 'a', field: 'a' }, comparison: { ...comparison, width: 0, state: '' },
  })
})

test('only explicit synchronous success applies the requested set', () => {
  for (const apply of [undefined, () => {}, () => false, () => { throw Error() }, async () => true])
    assert.equal(applyDesign({ applyDesign: apply }, config, 'editor', values), false)
  const host = { applyDesign(request) {
    assert.deepEqual(request, { screen: 'editor', values, comparison: true, state: 'open' })
    return true
  } }
  assert(applyDesign(host, config, 'editor', values, true, 'open'))
})

test('portable feedback rejects stale, unknown and noncanonical scopes and never grants a decision', () => {
  const key = scope(config, 'editor', values)
  const other = scope(config, 'editor', {})
  const entry = { note: 'Review', changes: {} }
  const records = { [key]: entry, [other]: entry }
  const marks = { [key]: approval('r1', entry) }
  const file = JSON.stringify({ ...JSON.parse(designFile('demo', 'r1', records)), decisions: marks })
  const restore = raw => readDesign(raw, 'demo', 'r1', config, ids)
  assert.deepEqual({ ...restore(file) }, records)
  assert.throws(() => readDesign(file, 'other', 'r1', config, ids))
  assert.throws(() => readDesign(file, 'demo', 'r2', config, ids))
  for (const bad of [key.replace('editor', 'other'), key.replace('"b"', '"c"'), 'editor', '[]'])
    assert.throws(() => restore(designFile('demo', 'r1', { [bad]: entry })))
  assert.equal(status(marks[other], 'r1', entry), 'Нужны изменения')
  assert.equal(status(invalidate(marks, key)[key], 'r1', entry), 'Утверждение устарело')
  assert.equal(status(invalidate(marks)[key], 'r1', entry), 'Утверждение устарело')
})

test('historical defaults do not replace the baseline or override an explicit URL', () => {
  const legacy = { ...config, initial: { layout: 'b' } }
  validateDesign(legacy, ids)
  assert.equal(readLink(url, legacy, 'viewer').values.layout, 'b')
  const baseline = link(url, legacy, { layout: 'a' })
  assert.equal(readLink(baseline, legacy, 'viewer').values.layout, 'a')
  assert.throws(() => validateDesign({ ...config, initial: { layout: 'c' } }, ids))
})

test('synthetic design choice is separate from approval and revoked by edits or import', () => {
  const key = scope(config, 'editor', values)
  const other = scope(config, 'editor', {})
  const slot = choiceKey('editor')
  const marks = recordChoice({}, key, 'r1', {})
  assert.deepEqual(readDecisions(JSON.stringify(marks), config, ids), marks)
  assert.throws(() => readDecisions(JSON.stringify({ [slot]: { revision: 'r1' } }), config, ids))
  assert.equal(marks[key], undefined)
  assert(chosen(marks[slot], key, 'r1', {}))
  assert(!chosen(marks[slot], other, 'r1', {}))
  assert(!chosen(marks[slot], key, 'r2', {}))
  assert(!chosen(marks[slot], key, 'r1', { note: 'new' }))
  for (const id of [key, undefined]) {
    const stale = invalidateDesign(marks, id)
    assert(!chosen(stale[slot], key, 'r1', {}))
    assert.equal(stale[slot].events.length, 1)
  }
  const revoked = recordChoice(marks, key, 'r1', {}, true)
  assert.equal(revoked[slot].events.length, 2)
  assert(!chosen(revoked[slot], key, 'r1', {}))
})

const history = {
  ...layout.options[0], defaultVersion:'now',
  versions:[
    { id:'old', status:'archived', at:'2025-11-28T15:00:00+03:00', snapshot:'private-old' },
    { id:'lost', status:'archived' },
    { id:'now', status:'current', at:'2025-11-28T12:00Z', snapshot:'private-now' },
    { id:'next', status:'proposed', at:'2025-11-28T11:00-03:00', snapshot:'private-next' },
  ],
}
const setup = option => ({...config,groups:[{...layout, options:[option,layout.options[1]]},field]})
const catalog = setup(history)

test('history validates references, dates and lifecycle independently and orders instants deterministically', () => {
  validateDesign(catalog, ids)
  assert.deepEqual(versions(history).map(v=>v.id), ['next','now','old','lost'])
  assert.match(versionDate(undefined), /неизвестна/)
  assert.match(versionDate(history.versions[0].at,'ru-RU','Europe/Berlin'), /13:00/)
  assert.match(versionDate(history.versions[0].at,'en-US','America/New_York'), /7:00 AM/)
  for (const change of [{id:'old'}, {id:'x@y'}, {at:'2025-02-29T10:00Z'}, {at:'2025-01-01T10:00'},
    {at:'2025-01-01T10:00+33:00'}, {snapshot:{}}, {status:'approved'}]) {
    const changed = history.versions.map(v=>v.id==='now'?{...v,...change}:v)
    assert.throws(()=>validateDesign(setup({...history, versions:changed}),ids))
  }
  for(const defaultVersion of ['old','unknown',undefined])
    assert.throws(()=>validateDesign(setup({...history,defaultVersion}),ids))
})

test('old links pin the default, one or multiple versions round-trip and missing snapshots never fall through', () => {
  assert(readLink(url.replace('#','&am.compare=removed,a@old,a@now#'),catalog,'editor').unavailable)
  assert(readLink(url.replace('#','&am.v.removed=a@old#'),catalog,'editor').unavailable)
  const group = catalog.groups[0]
  assert.equal(pin(group,'a'),'a@now')
  const legacy = readLink(url.replace('#','&am.compare=layout,a,b#'),catalog,'editor')
  assert.deepEqual(legacy.comparison.options,['a@now','b'])
  assert(!readLink(url.replace('#','&am.compare=layout,a#'),catalog,'editor').comparison)
  for(const options of [['a@old'],['a@old','a@now'],['a@removed','a@lost']]) {
    const comparison = {...legacy.comparison,options}
    const href = link(url,catalog,legacy.values,comparison)
    assert.deepEqual(readLink(href,catalog,'editor'),{values:legacy.values,comparison})
    assert(!href.includes('private'))
  }
  let calls = 0
  const host = { applyDesignVersion(request) {
    calls++
    assert.deepEqual(request,{screen:'editor',values:{layout:'a',field:'b'},comparison:true,state:'open',
      versions:{layout:{id:'old',snapshot:'private-old'}}})
    return true
  },applyDesign(){calls++;return true} }
  for(const id of ['a@lost','a@old@now','a@removed','b@old','a@']) {
    assert(!resolve(group,id).available)
    assert(!applyDesign(host,catalog,'editor',{layout:id}))
  }
  assert(!applyDesign({applyDesign:host.applyDesign},catalog,'editor',{layout:'a'}))
  assert(applyDesign(host,catalog,'editor',{layout:'a@old',field:'b'},true,'open'))
  assert.equal(calls,1)
  assert(!JSON.stringify(historyGroups(catalog)).includes('private'))
})

test('version scopes bind feedback, imports, choices and approval to exactly one retained version', () => {
  const before = scope(catalog,'editor',{layout:'a@old'})
  const after = scope(catalog,'editor',{layout:'a'})
  assert.notEqual(before,after)
  const feedback = {note:'old',changes:{}}
  const marks = recordChoice({[before]:approval('r',feedback)},before,'r',feedback)
  assert.equal(status(marks[after],'r',feedback),'Нужны изменения')
  assert(!chosen(marks[choiceKey('editor')],after,'r',feedback))
  const file = designFile('demo','r',{[before]:feedback,[after]:{note:'new'}})
  const restored = readDesign(file,'demo','r',catalog,ids)
  assert.equal(restored[before].note,'old')
  assert.equal(restored[after].note,'new')
  assert(!file.includes('private'))
  const removed = setup({...history,versions:history.versions.slice(1)})
  assert.throws(()=>readDesign(file,'demo','r',removed,ids))
  assert.throws(()=>readDecisions(JSON.stringify(marks),removed,ids))
  assert.throws(()=>readDesign(file,'demo','changed',catalog,ids))
  assert.throws(()=>readDesign(file.replaceAll('a@old','a'),'demo','r',catalog,ids))
  assert.equal(scope(setup({...history,defaultVersion:'next'}),'editor',{}),scope(catalog,'editor',{layout:'a@next'}))
})

test('current first, then newest snapshots and options, stable undated tail', () => {
  const group = { id:'view', label:'View', baseline:'base', options: [
    { id:'old', label:'Old', status:'proposed', at:'2026-01-01T10:00:00+02:00' },
    { id:'plain', label:'Plain', status:'proposed' },
    { id:'base', label:'Base', status:'current' },
    { id:'new', label:'New', status:'proposed', defaultVersion:'v1',
      versions:[{id:'v1',status:'proposed',at:'2026-01-01T09:00:00Z',snapshot:'file'}] },
    { id:'last', label:'Last', status:'proposed' },
  ] }
  validateDesign({groups:[group]},ids)
  assert.deepEqual(orderedChoices(group).map(o=>o.id),['base','new@v1','old','plain','last'])
  group.options[0].at = '2026-02-31T12:00Z'
  assert.throws(()=>validateDesign({groups:[group]},ids))
})
