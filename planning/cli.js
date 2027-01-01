#!/usr/bin/env node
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
  const usage = group === 'ui' ? uiUsage : 'app-master plan new <slug> [--dir directory] | plan ready|done <file> | roadmap validate|status|next|parallel [file] [--base ref] | requirements search <text> [--roadmap file | --plan file] [--json] | ' + uiUsage
  function allow(...keys) {
    if (extra !== undefined || Object.keys(values).some(key => key !== 'json' && !keys.includes(key))) throw Error(usage)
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
      if (action === 'ready') api.validatePlan(api.readJson(target))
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
