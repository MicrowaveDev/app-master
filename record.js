function units(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Expected nonnegative integer units')
  return value
}

export function createBudget({ maxAttempts, maxCost }) {
  units(maxAttempts)
  units(maxCost)
  let attempts = 0
  let spent = 0
  let stopped = false
  return Object.freeze({
    snapshot: () => ({ attempts, spent, stopped }),
    async run(ceiling, send) {
      units(ceiling)
      if (stopped || attempts >= maxAttempts || ceiling > maxCost - spent) {
        throw new RangeError('Budget exhausted or stopped')
      }
      attempts++
      spent += ceiling
      // Only a known, in-range cost releases the unused reservation.
      try {
        const { response, cost } = structuredClone(await send())
        if (response == null) throw new TypeError('Missing response')
        if (cost == null) {
          stopped = true
        } else {
          if (units(cost) > ceiling) throw new RangeError('Cost exceeded reservation')
          spent -= ceiling - cost
        }
        return { response, cost: cost ?? ceiling, estimated: cost == null }
      } catch (error) {
        stopped = true
        throw error
      }
    }
  })
}

export function record({ source, allowed, transport, budget, ceiling }) {
  if (allowed !== true || typeof source !== 'string' || !source.trim() ||
      typeof transport !== 'function' || typeof budget?.run !== 'function') {
    throw new TypeError('Recording requires explicit permission, source, transport and budget')
  }
  units(ceiling)
  return async request => {
    const input = structuredClone(request)
    const result = await budget.run(ceiling, () => transport(input))
    return { source, ...result }
  }
}
