import { constants, copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export function createPlan(name, directory = 'planning/plans') {
  if (typeof name !== 'string' || !slug.test(name)) throw Error('Expected a lowercase hyphenated slug')
  const file = join(directory, name + '.json')
  mkdirSync(directory, { recursive: true })
  copyFileSync(new URL('./template.json', import.meta.url), file, constants.COPYFILE_EXCL)
  return file
}

export function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    throw Error(file + ': ' + error.message)
  }
}

export function check(condition, message) {
  if (!condition) throw Error(message)
}
export function fields(value, names, at) {
  const keys = names.split(' ')
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)),
    at + ' requires exactly ' + names)
}
export function filled(value, at) {
  check(typeof value === 'string' && value.trim() &&
    !/\{\{|\}\}|^(TODO|TBD|FIXME)$/i.test(value.trim()), at + ' is empty or contains a placeholder')
}
function list(values, at, minimum = 1) {
  check(Array.isArray(values) && values.length >= minimum, at + ' requires an array of length >= ' + minimum)
  return values
}
function pathKey(key, at) {
  filled(key, at)
  check(key === key.trim() && !/[:\\\0]/.test(key) &&
    key.split('/').every(part => part && part !== '.' && part !== '..'), at + ' invalid repository path')
}
function reviewHeader(review, at, ...refs) {
  check(['approved', 'changes_requested'].includes(review.verdict), at + ' invalid verdict')
  for (const ref of refs) check(typeof ref === 'string' && /^[a-f0-9]{7,40}$/.test(ref), at + ' requires Git SHA')
}
function validatePre(pre) {
  fields(pre, 'base verdict files risks recommendations' + (Object.hasOwn(pre, 'prBase') ? ' prBase' : ''), 'preReview')
  reviewHeader(pre, 'preReview', pre.base, pre.prBase ?? pre.base)
  if (Object.hasOwn(pre, 'prBase')) check(/^[a-f0-9]{40}$/.test(pre.prBase), 'Expected full prBase')
  const paths = new Set()
  for (const row of list(pre.files, 'preReview.files')) {
    fields(row, 'path change check', 'preReview.files')
    pathKey(row.path, 'preReview.files')
    check(!paths.has(row.path), 'preReview duplicate path ' + row.path)
    paths.add(row.path)
    filled(row.change, 'preReview.files.change')
    filled(row.check, 'preReview.files.check')
  }
  for (const key of ['risks', 'recommendations']) {
    for (const text of list(pre[key], 'preReview.' + key, 0)) filled(text, 'preReview.' + key)
  }
}
function validatePost(post, requirements) {
  const deviations = Object.hasOwn(post, 'deviations')
  fields(post, 'plan commit verdict evidence' + (deviations ? ' deviations' : ''), 'postReview')
  reviewHeader(post, 'postReview', post.plan, post.commit)
  for (const key of deviations ? ['evidence', 'deviations'] : ['evidence']) {
    const record = post[key]
    check(record && typeof record === 'object' && !Array.isArray(record), 'postReview.' + key)
    for (const [name, text] of Object.entries(record)) {
      if (key === 'evidence') check(requirements.has(name), 'Unknown evidence ' + name)
      else pathKey(name, key)
      filled(text, key + '.' + name)
    }
  }
  for (const ref of requirements) check(Object.hasOwn(post.evidence, ref), 'Missing evidence ' + ref)
}

export function validatePlan(input, { complete = false } = {}) {
  fields(input, 'title source scope stages preReview postReview', 'plan')
  for (const key of ['title', 'source', 'scope']) filled(input[key], key)
  const { stages, preReview, postReview } = input
  const requirements = new Set()
  const coverage = { implementation: new Set(), verification: new Set(), review: new Set() }
  const last = list(stages, 'stages', 4).length - 1
  stages.forEach((stage, i) => {
    const at = 'stages.' + i
    fields(stage, 'kind owner orchestration tasks', at)
    const expected = i === 0 ? 'requirements' : i === last ? 'review' :
      i === last - 1 ? 'verification' : 'implementation'
    check(stage.kind === expected, at + ' expected ' + expected)
    filled(stage.owner, at + '.owner')
    filled(stage.orchestration, at + '.orchestration')
    if (i === last) check(stage.owner === 'subagent', 'Review owner must be subagent')
    list(stage.tasks, at + '.tasks').forEach((task, j) => {
      const row = at + '.tasks.' + j
      if (i === 0 && Object.hasOwn(task, 'spec')) {
        fields(task, 'refs spec done', row)
        filled(task.spec, row)
        check(/^[a-zA-Z][a-zA-Z0-9_-]*\/[a-z0-9-]+\/R[1-9]\d*$/.test(task.spec), row + ' invalid reference')
      } else {
        fields(task, 'refs text check done', row)
        filled(task.text, row + '.text')
        filled(task.check, row + '.check')
      }
      check(typeof task.done === 'boolean' && (!complete || task.done), row + ' requires done' + (complete ? '=true' : ' boolean'))
      for (const ref of list(task.refs, row + '.refs')) {
        if (i === 0) {
          check(task.refs.length === 1 && typeof ref === 'string' && /^R[1-9]\d*$/.test(ref) &&
            !requirements.has(ref), row + ' needs one unique requirement ID')
          requirements.add(ref)
        } else {
          check(requirements.has(ref), row + ' unknown requirement ' + ref)
          coverage[expected].add(ref)
        }
      }
    })
  })
  for (const [kind, refs] of Object.entries(coverage)) {
    for (const ref of requirements) check(refs.has(ref), kind + ' missing ' + ref)
  }
  if (preReview !== null) validatePre(preReview)
  if (postReview !== null) validatePost(postReview, requirements)
  if (postReview || stages[0].tasks.every(task => task.done)) {
    check(preReview?.verdict === 'approved', 'Approved preReview required')
  }
  if (complete) check(postReview?.verdict === 'approved', 'Approved postReview required')
  return input
}
