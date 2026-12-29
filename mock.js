const delays = { instant: 0, normal: 180, slow: 800, 'very-slow': 2000, error: 180 }

export function isNetworkMode(mode) {
  return typeof mode === 'string' && Object.hasOwn(delays, mode)
}

export function simulateRequest(mode, signal, count = 1, errorMessage = 'Network error') {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    if (!isNetworkMode(mode)) throw new RangeError('Unknown network mode')
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel)
      if (mode === 'error') reject(new Error(errorMessage))
      else resolve()
    }, delays[mode] * count)
    function cancel() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal?.addEventListener('abort', cancel, { once: true })
  })
}
