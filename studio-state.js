import { parseFeedback } from './review.js'

export const maxBytes = 500000

function checkSize(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > maxBytes)
    throw new RangeError('Invalid feedback size')
}

function nonempty(value, limit) {
  return typeof value === 'string' && value.trim() && value.length <= limit
}

export function validateRevision(revision) {
  if (typeof revision !== 'string' || !revision.trim()) throw new TypeError('Expected a build revision')
}

function comment(value) {
  const { id, target, text } = value
  if (
    !nonempty(id, 100) ||
    !nonempty(target, 1024) ||
    !nonempty(text, 3000) ||
    !/^(?:id|test|review|path):.+$/.test(target)
  )
    throw new TypeError('Invalid comment')
  return { id, target, text }
}

function versionOf(screens) {
  return Object.values(screens).some((item) => Object.hasOwn(item, 'comments')) ? 2 : 1
}

// Keep the existing screens-only storage slot. Only portable files have an envelope.
export function readFeedback(text, { project, ids }, local = false) {
  checkSize(text)
  const input = JSON.parse(text)
  const file = local ? { project, version: versionOf(input), screens: input } : input
  const { version, screens } = file
  if (![1, 2].includes(version) || version !== versionOf(screens)) throw new TypeError('Invalid version')
  const result = parseFeedback(local ? JSON.stringify(file) : text, { project, version, ids })
  const seen = new Set()
  for (const [key, item] of Object.entries(screens)) {
    if (!Object.hasOwn(item, 'comments')) continue
    if (!Array.isArray(item.comments) || !item.comments.length) throw new TypeError('Invalid comments')
    result[key].comments = item.comments.map((value) => {
      const entry = comment(value)
      if (seen.has(entry.id)) throw new TypeError('Duplicate comment')
      seen.add(entry.id)
      return entry
    })
  }
  return result
}

function compact({ note, changes, comments } = {}) {
  return {
    note: note || undefined,
    changes: changes && Object.keys(changes).length ? changes : undefined,
    comments: comments?.length ? comments : undefined,
  }
}

export function serialize(project, data) {
  const screens = Object.fromEntries(Object.entries(data).map(([id, item]) => [id, compact(item)]))
  const version = Object.values(screens).some((item) => item.comments) ? 2 : 1
  const file = JSON.stringify({ project, version, screens })
  checkSize(file)
  return { local: JSON.stringify(screens), file }
}

// Keep only the latest local decision per screen. Bind it to the exact reviewed
// edits as well as the build, even if another tab changes the feedback slot.
export function approval(revision, screen) {
  validateRevision(revision)
  return { revision, snapshot: JSON.stringify(compact(screen)) }
}

export function status(mark, revision, screen) {
  const pending =
    screen?.note || screen?.comments?.length || Object.keys(screen?.changes || {}).length
      ? 'Нужны изменения'
      : 'На проверке'
  if (!mark) return pending
  if (mark.revision !== revision || mark.snapshot !== approval(revision, screen).snapshot)
    return mark.fixed ? pending : 'Утверждение устарело'
  return mark.fixed ? 'Исправлено, на проверке' : 'Утверждено'
}

export function invalidate(marks, screenId) {
  return Object.fromEntries(
    Object.entries(marks).map(([id, mark]) => [
      id,
      screenId === undefined || screenId === id ? { revision: mark.revision, fixed: mark.fixed } : mark,
    ]),
  )
}

export function readMarks(raw) {
  if (raw === null) return {}
  const marks = JSON.parse(raw)
  if (!marks || typeof marks !== 'object' || Array.isArray(marks)) throw new TypeError('Invalid approvals')
  for (const mark of Object.values(marks)) {
    validateRevision(mark.revision)
    if (mark.snapshot !== undefined && typeof mark.snapshot !== 'string')
      throw new TypeError('Invalid snapshot')
  }
  return marks
}
