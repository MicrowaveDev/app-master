export function createUseAction(React) {
  const { useRef, useState } = React

  return function useAction(defaultMessage = 'Could not save changes. Please try again.') {
    const lock = useRef(false)
    const [activeKey, setActiveKey] = useState(null)
    const [error, setError] = useState('')
    const busy = activeKey !== null

    async function run(action, { key = 'submit', message = defaultMessage } = {}) {
      if (lock.current) return
      lock.current = true
      setActiveKey(key)
      setError('')
      try {
        await action()
      } catch (error) {
        if (error?.name !== 'AbortError') setError(error?.userMessage || message)
      } finally {
        lock.current = false
        setActiveKey(null)
      }
    }

    function bind(key, action, disabled = false) {
      return { disabled: busy || disabled, pending: activeKey === key, onClick: () => run(action, { key }) }
    }
    return { run, bind, activeKey, busy, error }
  }
}
