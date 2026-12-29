import { createUseAction } from './action.js'
import { isNetworkMode, simulateRequest } from './mock.js'

export function createMockReact(React) {
  const { createContext, createElement, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } = React
  const Network = createContext(null)

  function NetworkProvider({ request, children }) {
    return createElement(Network.Provider, { value: request }, children)
  }

  function useNetwork({ initialMode, onModeChange, errorMessage } = {}) {
    const [mode, setMode] = useState(isNetworkMode(initialMode) ? initialMode : 'normal')
    const current = useRef(mode)
    const options = useRef({ onModeChange, errorMessage })
    useLayoutEffect(() => {
      options.current = { onModeChange, errorMessage }
    }, [onModeChange, errorMessage])

    const select = useCallback(next => {
      if (!isNetworkMode(next)) return false
      current.current = next
      setMode(next)
      options.current.onModeChange?.(next)
      return true
    }, [])

    const request = useCallback((signal, count = 1) => {
      if (signal?.aborted) return Promise.reject(signal.reason)
      const name = current.current
      const { errorMessage } = options.current
      if (name === 'error') select('normal')
      return simulateRequest(name, signal, count, errorMessage)
    }, [select])
    return { mode, select, request }
  }

  function useRead(key, count = 1, cached = false) {
    const request = useContext(Network)
    const [attempt, setAttempt] = useState(0)
    const [result, setResult] = useState(null)
    const initial = useRef(cached)
    const enabled = !!request && key != null
    const retry = useCallback(() => setAttempt(n => n + 1), [])

    const pending = useRef(null)
    useLayoutEffect(() => {
      setResult(null)
      return () => pending.current?.abort()
    }, [key, request, count, attempt])

    // Start in the passive phase so StrictMode can replay effects before dispatch.
    useEffect(() => {
      if (!request || key == null) return
      const controller = new AbortController()
      const { signal } = controller
      pending.current = controller
      queueMicrotask(async () => {
        if (signal.aborted) return
        const hit = initial.current && attempt === 0
        initial.current = false
        try {
          if (!hit) await request(signal, count)
          if (!signal.aborted) setResult({ key, request, count, attempt, ready: true })
        } catch {
          if (!signal.aborted) setResult({ key, request, count, attempt, ready: false })
        }
      })
      return () => controller.abort()
    }, [key, request, count, attempt])

    const matches = result && Object.is(result.key, key) && result.request === request &&
      result.count === count && result.attempt === attempt
    const ready = enabled && (matches ? result.ready : initial.current && attempt === 0)
    const error = enabled && !!matches && !result.ready
    return { ready, loading: enabled && !ready && !error, error, retry }
  }

  function useSave(...deps) {
    const request = useContext(Network)
    const pending = useRef(null)
    useLayoutEffect(() => () => pending.current?.abort(), [request, ...deps])

    return action => async (...args) => {
      const controller = new AbortController()
      pending.current?.abort()
      pending.current = controller
      try {
        if (!request) controller.abort()
        else await request(controller.signal)
        controller.signal.throwIfAborted()
        return action(...args)
      } finally {
        if (pending.current === controller) pending.current = null
      }
    }
  }

  function usePreview({ ids, initialId, seed }) {
    const start = ids.includes(initialId) ? initialId : ids[0]
    const [selected, setSelected] = useState(start)
    const id = ids.includes(selected) ? selected : start
    const [data, setData] = useState(seed)
    const [revision, bump] = useState(0)

    function select(next) {
      if (!ids.includes(next)) return false
      setSelected(next)
      return true
    }

    function reset(next = id) {
      if (!ids.includes(next)) return false
      const fresh = seed()
      setSelected(next)
      setData(() => fresh)
      bump(n => n + 1)
      return true
    }
    return { id, select, reset, revision, data, setData }
  }

  return { useNetwork, NetworkProvider, useRead, useSave, useAction: createUseAction(React), usePreview }
}
