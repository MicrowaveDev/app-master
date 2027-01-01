import { context, loadSpecifications } from './specification.js'
import { execFileSync } from 'node:child_process'
import { isDeepStrictEqual as equal } from 'node:util'
import { dirname, relative, resolve, sep } from 'node:path'
import { check, readJson, validatePlan } from './plan.js'

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, {
      cwd, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
    }).trimEnd()
  } catch (error) {
    throw Error('Git ' + args.join(' ') + ' failed. Check refs and full history.', { cause: error })
  }
}
export function revision(directory, ref) {
  return git(directory, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}')
}
function contract({ postReview, stages, ...rest }) {
  return {
    ...rest,
    stages: stages.map(({ tasks, ...stage }) => ({
      ...stage, tasks: tasks.map(({ done, ...task }) => task)
    }))
  }
}

export function checkDone(target) {
  const input = validatePlan(readJson(target), { complete: true })
  verifyHistory(target, input)
  return input
}

// Roadmaps retain evidence at the report commit once the base contains it.
export function verifyHistory(target, input, baseTip) {
  const root = git(dirname(resolve(target)), 'rev-parse', '--show-toplevel')
  const file = relative(root, target).split(sep).join('/')
  check(!file.startsWith('../') && !/[:*?\[\\]/.test(file), 'Invalid plan path')
  const run = (...args) => git(root, ...args)
  const changes = (from, to) => run('diff', '--name-only', '--no-renames', '-z', from, to, '--')
    .split('\0').filter(Boolean)
  const { plan, commit, deviations = {} } = input.postReview
  const [start, approved, impl, head] = [input.preReview.base, plan, commit, 'HEAD']
    .map(ref => revision(root, ref))
  const report = run('log', '-1', '--format=%H', head, '--', file)
  check(report && equal(JSON.parse(run('show', head + ':' + file)), input), 'Commit the review report first')
  let landed = false
  if (baseTip) {
    try {
      run('merge-base', '--is-ancestor', report, baseTip)
      landed = true
    } catch (error) {
      if (error.cause.status !== 1) throw error
    }
  }
  check(start !== approved && approved !== impl && impl !== report, 'Separate BASE, PLAN, IMPL and report commits')
  for (const [from, to] of [[start, approved], [approved, impl], [impl, report], [report, head]]) {
    run('merge-base', '--is-ancestor', from, to)
  }

  function snapshot(stage, sha) {
    const ref = sha + ':' + file
    try {
      return contract(validatePlan(JSON.parse(run('show', ref))))
    } catch (error) {
      throw Error(stage + ' invalid snapshot at git show ' + ref + ': ' + error.message)
    }
  }
  const frozen = snapshot('PLAN', approved)
  check(frozen.preReview?.verdict === 'approved', 'PLAN needs approved preReview')
  // Inspect history so that a reversion cannot hide early implementation.
  const revisions = run('log', '--reverse', '--format=%H', start + '..' + approved, '--', file)
    .split('\n').filter(Boolean)
  const first = revisions.find(sha => snapshot('PLAN', sha).preReview?.verdict === 'approved')
  check(first && equal(changes(approved + '^', approved), [file]) &&
    !run('log', '-1', '--format=%H', start + '..' + first, '--', '.', ':(exclude)' + file),
    'PLAN must be isolated and approved before implementation')
  check(equal(frozen, snapshot('PLAN', first)), 'First approved plan contract changed')
  check(equal(frozen, snapshot('IMPL', impl)) && equal(frozen, contract(input)), 'Approved plan contract changed')
  const expected = new Set(frozen.preReview.files.map(row => row.path))
  check(expected.has(file), 'Include ' + file + ' in preReview.files')
  const actual = new Set(changes(start, impl))
  if (input.preReview.prBase) {
    const previous = revision(root, input.preReview.prBase)
    run('merge-base', '--is-ancestor', previous, start)
    for (const path of changes(previous, impl)) actual.add(path)
  }
  if (input.stages[0].tasks.some(t => t.spec)) verifyImports(root, input, snapshotRecords(root, impl))
  const differences = expected.symmetricDifference(actual)
  for (const name of differences) {
    check(Object.hasOwn(deviations, name), 'Explain deviation for ' + name)
  }
  for (const name of Object.keys(deviations)) check(differences.has(name), 'Obsolete deviation for ' + name)
  const stale = changes(impl, landed ? report : head).filter(name => name !== file)
  check(!stale.length, 'Stale review: ' + stale.join(', '))
  if (!landed) check(!run('status', '--porcelain', '--untracked-files=normal'), 'Dirty worktree. Check git status')
  return landed
}

// Read blobs only. Never materialize or follow a historical symlink.
export function snapshotRecords(root, sha, optional = false) {
  const tree = new Map(git(root, 'ls-tree', '-rzt', sha).split('\0').filter(Boolean).map(line => {
    const tab = line.indexOf('\t')
    return [line.slice(tab + 1), line.slice(0, 6)]
  }))
  tree.set('.', '040000')
  if (optional && !tree.has('modules.json')) return new Map()
  return loadSpecifications(root, { source: {
    read(path) {
      check(/^100/.test(tree.get(path)), 'Missing blob ' + path)
      const value = JSON.parse(git(root, 'show', sha + ':' + path))
      check(value, 'Invalid JSON document ' + path)
      return value
    },
    entries(path, optional) {
      if (optional && !tree.has(path)) return []
      check(tree.get(path) === '040000', 'Missing tree ' + path)
      const prefix = path === '.' ? '' : path + '/'
      return [...tree.keys()].filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
        .map(p => p.slice(prefix.length))
    }
  } })
}

export function imported(plan, records) {
  const refs = new Set(plan.stages[0].tasks.filter(t => t.spec).map(t => t.spec))
  for (const ref of refs) for (const link of context(records, ref).links) refs.add(link)
  return [...refs].map(ref => records.get(ref))
}

export function verifyImports(root, plan, records) {
  const current = imported(plan, records)
  if (current.length && plan.preReview) {
    const frozen = snapshotRecords(root, revision(root, plan.preReview.base))
    check(equal(current, imported(plan, frozen)), 'Stale specification contract')
  }
}

export function diffBase(base, cwd = '.') {
  check(base, 'Expected --base')
  const root = git(cwd, 'rev-parse', '--show-toplevel')
  const start = git(root, 'merge-base', revision(root, base), 'HEAD')
  const files = git(root, 'diff', '--name-only', '--no-renames', '-z', start, 'HEAD', '--').split('\0').filter(Boolean)
  return { root, start, files }
}

export function checkReady(target) {
  const plan = validatePlan(readJson(target))
  if (plan.stages[0].tasks.some(t => t.spec)) {
    const root = dirname(dirname(dirname(resolve(target))))
    verifyImports(root, plan, loadSpecifications(root))
  }
  return plan
}

export function verifyBase(root, plan) {
  git(root, 'merge-base', '--is-ancestor', revision(root, plan.preReview.base), 'HEAD')
}

// Compare an explicit revision with registered records on disk, including drafts.
export function specificationChanges(base, cwd = '.') {
  const root = git(cwd, 'rev-parse', '--show-toplevel')
  const sha = revision(root, base)
  const before = snapshotRecords(root, sha, true)
  const after = loadSpecifications(root, { optional: true })
  const changes = []
  for (const ref of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const old = before.get(ref) ?? null
    const current = after.get(ref) ?? null
    if (!equal(old, current)) changes.push({ ref, before: old, after: current })
  }
  return { base: sha, candidate: 'working-tree', changes }
}
