import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Reader, initialPage, screens } from './reader.jsx'

const key = 'reference-reader.page'
const store = {
  read: () => Number(localStorage.getItem(key) ?? initialPage),
  write(value) {
    try {
      localStorage.setItem(key, String(value))
    } catch (cause) {
      const error = new Error('Storage write failed', { cause })
      error.userMessage = 'Закладка не сохранена. Проверьте доступ к хранилищу и повторите.'
      throw error
    }
  },
  reset: () => localStorage.removeItem(key)
}

function App() {
  const requested = location.hash.slice(1)
  const [scene, navigate] = useState(Object.hasOwn(screens, requested) ? requested : 'book')
  const [revision, bump] = useState(0)
  const [resetError, setResetError] = useState(false)
  function reset() {
    try {
      store.reset()
      setResetError(false)
      navigate('book')
      bump(n => n + 1)
    } catch {
      setResetError(true)
    }
  }
  return <Reader {...{ store, scene, revision, navigate, reset, resetError }} />
}

createRoot(document.getElementById('root')).render(<App />)
