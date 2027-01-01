import { realpathSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { check, fields, filled, readJson, slug, validatePlan } from './plan.js'
import { revision, verifyHistory } from './git.js'

export const defaultRoadmap = 'planning/roadmap.json'

function index(rows, keys, at) {
  check(Array.isArray(rows), at + ' must be an array')
  const result = new Map()
  for (const row of rows) {
    fields(row, keys, at)
    filled(row.id, at + '.id')
    filled(row.title, at + '.title')
    check(!result.has(row.id), 'Duplicate ' + at + ' ID ' + row.id)
    result.set(row.id, row)
  }
  return result
}

export function validateGraph(data) {
  fields(data, 'version project milestones items', 'roadmap')
  check(data.version === 1, 'Expected roadmap version 1')
  filled(data.project, 'project')
  const milestones = index(data.milestones, 'id title', 'milestones')
  const items = index(data.items, 'id milestone module title dependsOn plan', 'items')
  const paths = new Set()
  for (const item of items.values()) {
    filled(item.module, item.id + '.module')
    check(milestones.has(item.milestone), item.id + ' unknown milestone')
    check(Array.isArray(item.dependsOn) && new Set(item.dependsOn).size === item.dependsOn.length,
      item.id + ' requires unique dependencies')
    for (const id of item.dependsOn) check(items.has(id), item.id + ' unknown dependency ' + id)
    if (item.plan !== null) {
      const match = typeof item.plan === 'string' && /^plans\/([^/]+)\.json$/.exec(item.plan)
      check(match && slug.test(match[1]) && !paths.has(item.plan), item.id + ' invalid or duplicate plan path')
      paths.add(item.plan)
    }
  }
  const done = new Set()
  const stack = new Set()
  function visit(id) {
    if (done.has(id)) return
    check(!stack.has(id), 'Dependency cycle at ' + id)
    stack.add(id)
    items.get(id).dependsOn.forEach(visit)
    stack.delete(id)
    done.add(id)
  }
  items.forEach(item => visit(item.id))
  return data
}

function load(file) {
  const roadmap = validateGraph(readJson(file))
  const directory = realpathSync(dirname(file))
  const plans = new Map()
  for (const item of roadmap.items) {
    if (!item.plan) continue
    const path = join(directory, item.plan)
    check(relative(directory, realpathSync(path)) === item.plan, 'Symlinked plan ' + item.plan)
    try {
      plans.set(item.id, validatePlan(readJson(path)))
    } catch (error) {
      throw Error(item.plan + ': ' + error.message)
    }
  }
  return { roadmap, directory, plans }
}

export function validateRoadmap(file = defaultRoadmap) {
  return load(file).roadmap
}

export function roadmapStatus(file = defaultRoadmap, { base } = {}) {
  const { roadmap, directory, plans } = load(file)
  const tip = base === undefined ? null : revision(directory, base)
  const landed = new Set()
  const items = roadmap.items.map(item => {
    const plan = plans.get(item.id)
    let status = 'unplanned'
    if (plan) {
      status = plan.preReview?.verdict === 'approved' ? 'approved' : 'planned'
      if ([plan.preReview, plan.postReview].some(r => r?.verdict === 'changes_requested')) status = 'changes_requested'
      if (plan.postReview?.verdict === 'approved') {
        try {
          validatePlan(plan, { complete: true })
          if (verifyHistory(join(directory, item.plan), plan, tip)) {
            landed.add(item.id)
            status = 'landed'
          } else status = 'reviewed'
        } catch (error) {
          return { ...item, status: 'stale', reason: error.message }
        }
      }
    }
    return { ...item, status }
  })
  // A landed item only satisfies downstream edges once its own chain is clear.
  const byId = new Map(items.map(item => [item.id, item]))
  function satisfied(id) {
    const item = byId.get(id)
    item.blockedBy ??= item.dependsOn.filter(parent => !satisfied(parent))
    return landed.has(id) && item.blockedBy.length === 0
  }
  for (const item of items) satisfied(item.id)
  return { project: roadmap.project, base: tip, items }
}

export function nextItems(file, options) {
  return roadmapStatus(file, options).items.filter(item =>
    !item.blockedBy.length && !['landed', 'reviewed'].includes(item.status))
}

export function parallelItems(file = defaultRoadmap, options) {
  const modules = new Set()
  const paths = new Set()
  return nextItems(file, options).filter(item => {
    const files = item.plan ? readJson(join(dirname(file), item.plan)).preReview?.files ?? [] : []
    if (modules.has(item.module) || files.some(row => paths.has(row.path))) return false
    modules.add(item.module)
    files.forEach(row => paths.add(row.path))
    return true
  })
}

export function searchRequirements(query, file = defaultRoadmap) {
  check(typeof query === 'string' && query.trim(), 'Expected search text')
  const matches = []
  function search(plan, path, item = null) {
    for (const task of plan.stages[0].tasks) {
      const [id] = task.refs
      const evidence = plan.postReview?.evidence[id] ?? null
      const values = [id, task.text, task.check, plan.title, plan.source, path, evidence,
        item?.id, item?.module, item?.title, ...(plan.preReview?.files ?? []).map(row => row.path)]
      if (values.some(v => v?.toLowerCase().includes(query.trim().toLowerCase()))) {
        matches.push({ item: item?.id ?? null, plan: path, id, text: task.text, check: task.check, evidence })
      }
    }
  }
  const data = readJson(file)
  if (data && Object.hasOwn(data, 'stages')) search(validatePlan(data), file)
  else {
    const { roadmap, plans } = load(file)
    for (const item of roadmap.items) if (item.plan) search(plans.get(item.id), item.plan, item)
  }
  return matches
}
