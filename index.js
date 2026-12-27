import { isDeepStrictEqual as equal } from 'node:util'
export { runToolLoop } from './loop.js'
export { createBudget, record } from './record.js'

const fields = ['input', 'state', 'hash', 'context']
const present = value => value != null && (typeof value !== 'string' || value.trim() !== '')
const complete = key => fields.every(field => present(key?.[field]))
const label = value => typeof value === 'string' && present(value)

export function lookup(rows, key, { source, historical = false, valid, variant } = {}) {
  if (!Array.isArray(rows) || typeof valid !== 'function' || typeof variant !== 'function' ||
      (source !== undefined && !label(source)) || typeof historical !== 'boolean') {
    throw new TypeError('Invalid lookup options')
  }
  if (!complete(key)) return { status: 'INCOMPLETE' }
  const candidates = rows.filter(row => row && label(row.source) &&
    (source === undefined || row.source === source) && equal(row.input, key.input) &&
    present(row.response) && valid(structuredClone(row.response)) === true)
  if (!candidates.length) return { status: 'MISS' }
  const sameState = candidates.filter(row => equal(row.state, key.state))
  const exact = sameState.filter(row => equal(row.hash, key.hash))
  const pool = exact.length || !historical ? exact :
    sameState.filter(row => equal(row.context, key.context))
  if (!pool.length) return { status: 'STALE' }

  const variants = new Set()
  for (const row of pool) {
    if (!complete(row)) return { status: 'INCOMPLETE' }
    const id = variant(structuredClone(row.response))
    if (typeof id !== 'string') throw new TypeError('Expected a string variant')
    variants.add(id)
  }
  if (variants.size !== 1) return { status: 'AMBIGUOUS' }
  const { source: origin, response } = pool[0]
  return { status: exact.length ? 'MATCH' : 'HISTORICAL', source: origin, response: structuredClone(response) }
}

export function shouldBlock({ status, errors = [] }) {
  return errors.length > 0 || !['MATCH', 'DIRECT', 'HISTORICAL'].includes(status)
}

export function summarize(turns) {
  const totals = { turns: 0, gaps: 0, blocked: 0, errors: 0, warnings: 0 }
  const counts = new Map()
  for (const turn of turns) {
    totals.turns++
    const { status } = turn
    if (status !== 'MATCH' && status !== 'DIRECT') totals.gaps++
    counts.set(status, (counts.get(status) ?? 0) + 1)
    if (shouldBlock(turn)) totals.blocked++
    totals.errors += (turn.errors ?? []).length
    totals.warnings += (turn.warnings ?? []).length
  }
  return { ...totals, counts: Object.fromEntries(counts) }
}

// A lookup transport for runToolLoop. A gap never triggers another provider.
export function replay(rows, options) {
  return request => {
    const result = lookup(rows, request, options)
    if (shouldBlock(result)) throw Object.assign(new Error(result.status), { result })
    return result
  }
}
