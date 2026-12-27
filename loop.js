// The adapter owns wire formats. Each step sees all prior responses and outputs.
export async function runToolLoop({ request, transport, calls, tools, maxSteps, maxCalls }) {
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 1 ||
      !Number.isSafeInteger(maxCalls) || maxCalls < 0) throw new RangeError('Invalid loop limits')
  if (typeof request !== 'function' || typeof transport !== 'function' ||
      typeof calls !== 'function' || !tools || typeof tools !== 'object') {
    throw new TypeError('Invalid loop adapters')
  }
  const seen = new Set()
  const steps = []
  for (let step = 0; step < maxSteps; step++) {
    const input = await request(structuredClone(steps))
    const result = structuredClone(await transport(input))
    if (!result || typeof result.source !== 'string' || !result.source.trim() || result.response == null) {
      throw new TypeError('Missing source or response')
    }
    const batch = calls(structuredClone(result.response))
    if (!Array.isArray(batch)) throw new TypeError('Expected a call array')
    const outputs = []
    steps.push({ ...result, outputs })
    if (!batch.length) return { response: result.response, steps }
    if (step + 1 === maxSteps) throw new RangeError('Step limit reached')
    if (batch.length > maxCalls - seen.size) throw new RangeError('Call limit reached')

    // Validate the entire batch before executing any effects.
    const pending = Array.from(batch, ({ call_id, name, arguments: args }) => {
      if (typeof call_id !== 'string' || !call_id.trim() || seen.has(call_id)) {
        throw new TypeError('Missing or duplicate call_id')
      }
      seen.add(call_id)
      if (typeof name !== 'string' || !name.trim() || !Object.hasOwn(tools, name) ||
          typeof tools[name] !== 'function') throw new TypeError('Unknown tool')
      return { call_id, run: tools[name], args: structuredClone(args) }
    })
    for (const { call_id, run, args } of pending) {
      const output = await run(args, call_id)
      outputs.push({ call_id, output: structuredClone(output) })
    }
  }
}
