// Inputs are decoded, tightly packed 8-bit RGBA frames. No file or browser access.
function dimensions(frame) {
  const { width, height, data } = frame ?? {}
  if (!Number.isSafeInteger(width) || width <= 0 ||
      !Number.isSafeInteger(height) || height <= 0 ||
      !(data instanceof Uint8Array || data instanceof Uint8ClampedArray) ||
      data.length !== width * height * 4)
    throw new TypeError('Expected a non-empty RGBA frame')
  return { width, height }
}

export function comparePixels(reference, actual) {
  const expectedSize = dimensions(reference)
  const actualSize = dimensions(actual)
  const { width, height } = expectedSize
  if (width !== actualSize.width || height !== actualSize.height)
    return { ok: false, reason: 'size', expectedSize, actualSize }

  const a = reference.data
  const b = actual.data
  const data = new Uint8Array(a.length)
  let changed = 0
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i+1] !== b[i+1] || a[i+2] !== b[i+2] || a[i+3] !== b[i+3]) {
      changed++
      data[i] = 255
      data[i+2] = 128
    } else {
      const gray = 180 + (a[i] + a[i+1] + a[i+2]) / 12
      data[i] = data[i+1] = data[i+2] = gray
    }
    data[i+3] = 255
  }
  return { ok: changed === 0, changed, width, height, diff: { width, height, data } }
}

// An independent manifest catches even a case omitted from both captures.
export function compareScreens(ids, references, actuals) {
  if (!Array.isArray(ids) || !ids.length || !(references instanceof Map) || !(actuals instanceof Map))
    throw new TypeError('Expected case IDs and two frame maps')
  const known = new Set()
  for (const id of ids) {
    if (typeof id !== 'string' || !id.trim() || known.has(id))
      throw new TypeError('Invalid or duplicate case ID')
    known.add(id)
  }
  for (const id of references.keys())
    if (!known.has(id)) throw new Error(`Unknown reference: ${id}`)
  for (const id of actuals.keys())
    if (!known.has(id)) throw new Error(`Unknown case: ${id}`)

  const results = ids.map(id => {
    if (!references.has(id)) return { id, ok: false, reason: 'missing-reference' }
    if (!actuals.has(id)) return { id, ok: false, reason: 'missing-actual' }
    return { id, ...comparePixels(references.get(id), actuals.get(id)) }
  })
  return { ok: results.every(result => result.ok), results }
}
