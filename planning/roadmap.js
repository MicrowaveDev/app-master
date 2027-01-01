import { context, loadSpecifications, searchSpecifications } from './specification.js'
import { lstatSync, realpathSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { check, fields, filled, readJson, slug, validatePlan } from './plan.js'
import { revision, verifyBase, verifyHistory, verifyImports, diffBase, snapshotRecords } from './git.js'

export const defaultRoadmap = 'planning/roadmap.json'

function index(rows, keys, at) {
  check(Array.isArray(rows), at + ' must be an array')
  const result = new Map()
  for (const row of rows) {
    fields(row, keys + (at === 'items' ? ['kind','parent','refs','issue'].filter(k => Object.hasOwn(row,k)).map(k => ' ' + k).join('') : ''), at)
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
    const { kind = 'task', refs = [] } = item
    check(['task','epic','research'].includes(kind), 'Invalid kind ' + item.id)
    if (item.issue !== undefined) filled(item.issue, 'issue')
    if (item.parent !== undefined) check(items.get(item.parent)?.kind === 'epic', 'Expected epic parent')
    check(Array.isArray(refs) && new Set(refs).size === refs.length, 'Invalid refs')
    refs.forEach(ref => filled(ref, 'ref'))
    if (kind === 'epic') check(!item.parent && item.plan === null && !item.dependsOn.length, 'Epic must be a group')
    filled(item.module, item.id + '.module')
    check(milestones.has(item.milestone), item.id + ' unknown milestone')
    check(Array.isArray(item.dependsOn) && new Set(item.dependsOn).size === item.dependsOn.length,
      item.id + ' requires unique dependencies')
    for (const id of item.dependsOn) check(items.has(id) && items.get(id).kind !== 'epic', item.id + ' unknown dependency ' + id)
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
  check(!lstatSync(file).isSymbolicLink() && !lstatSync(dirname(file)).isSymbolicLink(), 'Symlinked roadmap')
  const roadmap = validateGraph(readJson(file))
  const directory = realpathSync(dirname(file))
  const root = dirname(directory)
  const records = loadSpecifications(root, { optional: true })
  const plans = new Map()
  for (const item of roadmap.items) {
    for (const ref of item.refs ?? []) context(records, ref)
    if (!item.plan) continue
    const path = join(directory, item.plan)
    check(relative(directory, realpathSync(path)) === item.plan, 'Symlinked plan ' + item.plan)
    try {
      plans.set(item.id, validatePlan(readJson(path)))
    } catch (error) {
      throw Error(item.plan + ': ' + error.message)
    }
  }
  return { roadmap, directory, plans, records, root }
}

export function validateRoadmap(file = defaultRoadmap) {
  const { roadmap, plans, records, root } = load(file)
  for (const plan of plans.values()) {
    if (!plan.stages[0].tasks.some(t => t.spec)) continue
    const source = plan.postReview?.verdict === 'approved' ?
      snapshotRecords(root, revision(root, plan.preReview.base)) : records
    for (const task of plan.stages[0].tasks) if (task.spec) context(source, task.spec)
  }
  return roadmap
}

export function roadmapStatus(file = defaultRoadmap, { base } = {}) {
  const { roadmap, directory, plans, records, root } = load(file)
  const tip = base === undefined ? null : revision(directory, base)
  const landed = new Set()
  const items = roadmap.items.map(item => {
    const plan = plans.get(item.id)
    let status = 'unplanned'
    if (plan) {
      status = plan.preReview?.verdict === 'approved' ? 'approved' : 'planned'
      if ([plan.preReview, plan.postReview].some(r => r?.verdict === 'changes_requested')) status = 'changes_requested'
      if (status !== 'changes_requested' && !plan.postReview) {
        try {
          if (plan.preReview) verifyBase(root, plan)
          verifyImports(root, plan, records)
        } catch (error) {
          return { ...item, status: 'stale', reason: error.message }
        }
      }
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
    const refs = new Set(item.refs)
    if (status !== 'landed') {
      for (const task of plan?.stages[0].tasks ?? []) if (task.spec) refs.add(task.spec)
    }
    const pending = []
    for (const ref of refs) {
      const row = records.get(ref)
      if (!row || row.status !== 'accepted') pending.push(ref)
      for (const link of row?.links ?? []) refs.add(link)
    }
    return { ...item, status, pending }
  })
  // A landed item only satisfies downstream edges once its own chain is clear.
  const byId = new Map(items.map(item => [item.id, item]))
  function satisfied(id) {
    const item = byId.get(id)
    item.blockedBy ??= item.dependsOn.filter(parent => !satisfied(parent))
    return landed.has(id) && item.blockedBy.length === 0
  }
  for (const item of items) {
    satisfied(item.id)
    const children = item.kind === 'epic' && items.filter(row => row.parent === item.id)
    item.action = children ? (children.length ? 'track' : 'breakdown') :
      item.blockedBy.length ? 'wait' :
      item.status === 'landed' ? 'done' :
      ['stale','changes_requested'].includes(item.status) ? 'repair' :
      item.kind !== 'research' && item.pending.length ? 'decide' :
      item.status === 'reviewed' ? 'land' :
      item.status === 'unplanned' ? 'plan' :
      item.status === 'planned' ? 'pre-review' :
      plans.get(item.id).stages.slice(0,-1).every(stage => stage.tasks.every(task => task.done)) ? 'post-review' :
      item.kind === 'research' ? 'research' : 'implement'
  }
  return { project: roadmap.project, base: tip, items }
}

export function nextItems(file, options) {
  return roadmapStatus(file, options).items.filter(item =>
    !['done','track','wait','land'].includes(item.action))
}

export function parallelItems(file = defaultRoadmap, options) {
  const modules = new Set()
  const paths = new Set()
  return readyItems(file, options).filter(item => {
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
  function search(plan, path, item = null, root = dirname(dirname(dirname(resolve(file))))) {
    const source = plan.stages[0].tasks.some(t => t.spec) && (plan.preReview ?
      snapshotRecords(root, revision(root, plan.preReview.base)) : loadSpecifications(root))
    for (const raw of plan.stages[0].tasks) {
      const task = raw.spec ? { ...raw, ...context(source, raw.spec) } : raw
      const [id] = task.refs
      const evidence = plan.postReview?.evidence[id] ?? null
      const values = [id, task.spec, task.text, task.check, plan.title, plan.source, path, evidence,
        item?.issue, item?.id, item?.module, item?.title, ...(plan.preReview?.files ?? []).map(row => row.path)]
      if (values.some(v => v?.toLowerCase().includes(query.trim().toLowerCase()))) {
        matches.push({ item: item?.id ?? null, plan: path, id, text: task.text, check: task.check, evidence })
      }
    }
  }
  check(!lstatSync(file).isSymbolicLink() && !lstatSync(dirname(file)).isSymbolicLink(), 'Symlinked search target')
  const data = readJson(file)
  if (data && Object.hasOwn(data, 'stages')) search(validatePlan(data), file)
  else {
    const { roadmap, plans, records, root } = load(file)
    const found = searchSpecifications(records, query)
    const linked = new Set()
    for (const item of roadmap.items) {
      if (item.plan) search(plans.get(item.id), item.plan, item, root)
      const hit = [item.id, item.module, item.title, item.issue].some(v => v?.toLowerCase().includes(query.trim().toLowerCase()))
      for (const ref of item.refs ?? []) {
        const row = records.get(ref)
        linked.add(ref)
        if (hit || found.includes(row)) matches.push({ ...row, item: item.id, plan: item.plan })
      }
      if (hit && !item.plan && !item.refs?.length) matches.push({ item: item.id, plan: null, text: item.title })
    }
    for (const row of found) if (!linked.has(row.ref)) matches.push({ ...row, item: null, plan: null })
  }
  return matches
}

export function readyItems(file, options) {
  return nextItems(file, options).filter(i => ['research','implement'].includes(i.action))
}

export function reviewItems(file, options) {
  return nextItems(file, options).filter(i => ['repair','pre-review','post-review'].includes(i.action))
}

export function breakdownItems(file, options) {
  return nextItems(file, options).filter(i => i.action === 'breakdown')
}

export function taskContext(id, file = defaultRoadmap, options) {
  const { plans, records, root } = load(file)
  const { items } = roadmapStatus(file, options)
  const item = items.find(row => row.id === id)
  check(item, 'Unknown task ' + id)
  const plan = plans.get(id) ?? null
  const historical = plan?.preReview && plan.stages[0].tasks.some(t => t.spec) ?
    snapshotRecords(root, revision(root, plan.preReview.base)) : records
  return {
    item, plan,
    dependencies: items.filter(row => item.dependsOn.includes(row.id)),
    children: items.filter(row => row.parent === id),
    specifications: (item.refs ?? []).map(ref => context(records, ref)),
    imports: (plan?.stages[0].tasks ?? []).filter(t => t.spec).map(t => context(historical, t.spec))
  }
}

export function impact(ref, file = defaultRoadmap) {
  const { roadmap, plans, records } = load(file)
  context(records, ref)
  const affected = new Set([ref])
  for (const id of affected) {
    for (const row of records.values()) if (row.links.includes(id) || row.supersedes === id) affected.add(row.ref)
  }
  const items = new Set()
  for (const item of roadmap.items) {
    if (item.refs?.some(id => affected.has(id)) ||
        plans.get(item.id)?.stages[0].tasks.some(t => affected.has(t.spec))) items.add(item.id)
  }
  for (const id of items) {
    for (const item of roadmap.items) if (item.dependsOn.includes(id) || item.id === id && item.parent)
      items.add(item.id === id ? item.parent : item.id)
  }
  return { refs: [...affected], items: [...items] }
}

export function checkCoverage(file = defaultRoadmap, { base } = {}) {
  const { root, start, files } = diffBase(base, dirname(file))
  const { plans, directory } = load(file)
  const { items } = roadmapStatus(file, { base })
  const reviewed = items.filter(item => {
    if (item.status !== 'reviewed' || item.blockedBy.length || (item.kind !== 'research' && item.pending.length)) return false
    const { preReview } = plans.get(item.id)
    return files.includes(relative(root, join(directory, item.plan)).replaceAll('\\', '/')) &&
      revision(root, preReview.prBase ?? preReview.base) === start
  })
  check(files.length && reviewed.length === 1, 'Expected one reviewed plan covering the entire PR from ' + start)
  return { item: reviewed[0].id, start, files }
}
