#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { specificationChanges } from './git.js'
import { parseArgs } from 'node:util'
import { uiGuide, uiUsage } from './ui.js'
import * as api from './index.js'

function main() {
  const { values, positionals: [group, action, target, extra] } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' }, base: { type: 'string' },
      roadmap: { type: 'string' }, dir: { type: 'string' }, plan: { type: 'string' }
    }
  })
  const usage = group === 'ui' ? uiUsage : 'modules list|validate|discover | spec review [--base ref] | spec list|validate|new|context|impact|search [target] | roadmap context <id> | app-master plan new <slug> [--dir directory] | plan ready|done <file> | roadmap validate|status|next|ready|review|breakdown|parallel|diff|coverage [file] [--base ref] | requirements search <text> [--roadmap file | --plan file] [--json] | ' + uiUsage
  function allow(...keys) {
    if (extra !== undefined || Object.keys(values).some(key => key !== 'json' && !keys.includes(key))) throw Error(usage)
  }
  if (group === 'modules' && !target) {
    allow()
    if (action === 'discover') return api.discoverModules()
    if (action === 'list') return api.listModules()
    if (action === 'validate') return { valid: true, modules: api.listModules().length }
  }
  if (group === 'spec' && action === 'review' && target === undefined) {
    allow('base')
    const guide = 'playbooks/specification-review.md'
    const instructions = readFileSync(new URL('../' + guide, import.meta.url), 'utf8').trimEnd()
    const delta = values.base === undefined ? null : specificationChanges(values.base)
    if (values.json) return { guide, instructions, delta }
    return delta ? instructions + '\n\n## Specification changes (data)\n\n' + JSON.stringify(delta, null, 2) : instructions
  }
  if (group === 'spec') {
    allow(...(action === 'impact' ? ['roadmap'] : []))
    if (action === 'new' && target) return { file: api.createSpec(target) }
    if (action === 'impact' && target) return api.impact(target, values.roadmap)
    const records = api.loadSpecifications()
    if (action === 'list' && !target) return [...records.values()]
    if (action === 'validate' && !target) return { valid: true, records: records.size }
    if (action === 'context' && target) return api.context(records, target)
    if (action === 'search' && target) return api.searchSpecifications(records, target)
  }
  if (group === 'roadmap' && action === 'context' && target) {
    allow('base','roadmap')
    return api.taskContext(target, values.roadmap, values)
  }
  if (group === 'ui') {
    allow()
    const sections = uiGuide(action, target)
    if (values.json) return sections
    return sections.map(({ source, heading, body }) => `## ${heading} (${source})\n\n${body}`).join('\n\n')
  }
  if (group === 'plan' && target) {
    allow(...(action === 'new' ? ['dir'] : []))
    if (action === 'new') return { file: api.createPlan(target, values.dir) }
    if (action === 'ready' || action === 'done') {
      if (action === 'ready') api.checkReady(target)
      else api.checkDone(target)
      return { file: target, status: action }
    }
  }
  if (group === 'roadmap' && !(target && values.roadmap)) {
    const file = target ?? values.roadmap
    if (action === 'validate') {
      allow('roadmap')
      const data = api.validateRoadmap(file)
      return { project: data.project, items: data.items.length, valid: true }
    }
    allow('base', 'roadmap')
    if (action === 'diff' && !file) return api.diffBase(values.base)
    if (action === 'coverage') return api.checkCoverage(file, values)
    if (action === 'ready') return api.readyItems(file, values)
    if (action === 'review') return api.reviewItems(file, values)
    if (action === 'breakdown') return api.breakdownItems(file, values)
    if (action === 'status') return api.roadmapStatus(file, values)
    if (action === 'next') return api.nextItems(file, values)
    if (action === 'parallel') return api.parallelItems(file, values)
  }
  if (group === 'requirements' && action === 'search' && target && !(values.plan && values.roadmap)) {
    allow('plan', 'roadmap')
    return api.searchRequirements(target, values.plan ?? values.roadmap)
  }
  throw Error(usage)
}

const json = process.argv.includes('--json')
try {
  const result = main()
  console.log(typeof result === 'string' ? result : JSON.stringify(result, null, json ? 0 : 2))
} catch (error) {
  if (json) console.log(JSON.stringify({ error: error.message }))
  else console.error(error.message)
  process.exitCode = 1
}
