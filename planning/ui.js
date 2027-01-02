import { readFileSync } from 'node:fs'

const design = 'ui-design-review.md'
const checks = 'ui-checks.md'
const templates = 'ui-templates.md'
const mocks = 'from-brief.md'
const copy = [checks, 'Check copy with help closed']
const settings = [checks, 'Check saved and effective settings']
const help = [checks, 'Exercise contextual help']
const closed = [design, 'Make the task clear with help closed']

const topics = {
  settings: {
    context: [closed, copy, settings],
    review: [copy, settings, [checks, 'Can a new user finish without knowing the architecture?']]
  },
  navigation: {
    context: [[design, 'Keep navigation predictable'], [checks, 'Decide what the interface remembers']],
    review: [[checks, 'Review the transitions'], [checks, 'Compare equivalent destinations'],
      [checks, 'Check each page and window against the map']]
  },
  forms: {
    context: [[design, 'Multi-step forms'], [design, 'Justify every modal interruption']],
    review: [[checks, 'Walk through a multi-step form'], [checks, 'Test interruptions and draft loss']]
  },
  help: {
    context: [closed, copy, help],
    review: [copy, help, [checks, 'Can a new user finish without knowing the architecture?']]
  },
  layout: {
    context: [[design, 'First viewport test'], [checks, 'Make the visual hierarchy deliberate']],
    review: [[checks, 'Compare screens and states'], [templates, 'Layout evidence for the second pass']]
  },
  mocks: {
    context: [[mocks, 'Share React views'], [mocks, 'Keep review controls outside the product UI']],
    review: [[checks, 'Review an interactive mock'], [checks, 'Check component reuse']]
  }
}

export const uiUsage = 'app-master ui context|review <topic> [--json] (' + Object.keys(topics).join(', ') + ')'

export function uiGuide(action, topic) {
  if (!['context', 'review'].includes(action) || !Object.hasOwn(topics, topic)) throw Error(uiUsage)
  const sections = action === 'context'
    ? [[design, 'Check local product decisions'], ...topics[topic].context, [design, '3. Review independently before choosing']]
    : [[templates, 'Second pass and handoff'], ...topics[topic].review]

  // Select only the text up to the next heading, including when it is a subheading.
  const documents = new Map()
  return sections.map(([file, heading]) => {
    const source = 'playbooks/' + file
    if (!documents.has(file)) {
      const markdown = readFileSync(new URL('../' + source, import.meta.url), 'utf8')
      documents.set(file, markdown.split(/^#{1,6} /m))
    }
    const matches = documents.get(file).filter(part => part.split(/\r?\n/, 1)[0] === heading)
    const body = matches[0]?.slice(heading.length).trim()
    if (matches.length !== 1 || !body) throw Error(`Expected one nonempty section "${heading}" in ${source}`)
    return { source, heading, body }
  })
}
