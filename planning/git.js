import { execFileSync } from 'node:child_process'
import { isDeepStrictEqual as equal } from 'node:util'
import { dirname, relative, resolve, sep } from 'node:path'
import { check, readJson, validatePlan } from './plan.js'

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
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
  check(equal(frozen, snapshot('IMPL', impl)) && equal(frozen, contract(input)), 'Approved plan contract changed')
  const expected = new Set(frozen.preReview.files.map(row => row.path))
  check(expected.has(file), 'Include ' + file + ' in preReview.files')
  const differences = expected.symmetricDifference(new Set(changes(start, impl)))
  for (const name of differences) {
    check(Object.hasOwn(deviations, name), 'Explain deviation for ' + name)
  }
  for (const name of Object.keys(deviations)) check(differences.has(name), 'Obsolete deviation for ' + name)
  const stale = changes(impl, landed ? report : head).filter(name => name !== file)
  check(!stale.length, 'Stale review: ' + stale.join(', '))
  if (!landed) check(!run('status', '--porcelain', '--untracked-files=normal'), 'Dirty worktree. Check git status')
  return landed
}
