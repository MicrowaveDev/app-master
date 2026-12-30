import './design.css'
import React, { useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createMockReact } from '@microwavedev/app-master/react'
import { Reader, initialPage, screens } from './reader.jsx'

const { useNetwork, NetworkProvider, useSave } = createMockReact(React)
const groups = [['Чтение', screens]]

function PreviewForm(props) {
  const save = useSave()
  return <Reader {...props} save={save} />
}

function Preview({ store, studio, start }) {
  const network = useNetwork({
    initialMode: new URLSearchParams(location.search).get('network') || 'instant',
    onModeChange: mode => studio?.networkChanged(mode)
  })
  const [scene, navigate] = useState(Object.hasOwn(screens, start) ? start : 'book')
  const [revision, bump] = useState(0)
  const [copy, setCopy] = useState({ changes: {}, editing: false })
  const [resetError, setResetError] = useState(false)

  function reset(next) {
    if (!Object.hasOwn(screens, next)) return
    try {
      store.reset()
      setResetError(false)
      navigate(next)
      bump(n => n + 1)
    } catch {
      setResetError(true)
    }
  }

  useLayoutEffect(() => {
    if (!studio) return
    function keydown(event) {
      if (event.key === 'Escape') studio.exitEdit()
      if (copy.editing && event.key !== 'Tab') event.preventDefault()
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  }, [studio, copy.editing])

  useLayoutEffect(() => {
    if (!studio) return
    const snapshots = new Map([
      ['v2', 'reader-cover-card'], ['v3', 'reader-cover-wide'], ['v4', 'reader-cover-inline'],
    ])
    window.applyDesignVersion = request => {
      const book = request.versions.book
      if (request.values.book !== 'cover' || !book || snapshots.get(book.id) !== book.snapshot) return false
      return apply(request, book.snapshot)
    }
    window.applyDesign = request => apply(request, '')
    function apply({ screen, values, state }, snapshot) {
      if (screen !== scene || (state && (scene !== 'edit' || !['open', 'selected', 'recovery'].includes(state))))
        return false
      document.body.dataset.snapshot = snapshot
      document.body.dataset.book = values.book
      document.body.dataset.actions = values.actions || ''
      const input = document.getElementById('page')
      if (state === 'open') input.focus()
      if (state === 'selected' || state === 'recovery') {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
        setter.call(input, state === 'selected' ? '140' : '313')
        input.dispatchEvent(new Event('input', { bubbles: true }))
        if (state === 'recovery') queueMicrotask(() => input.form?.requestSubmit())
      }
      return true
    }
    window.jump = reset
    window.selectNetwork = network.select
    window.setCopy = (changes, editing) => setCopy({ changes, editing })
    studio.networkChanged(network.mode)
    studio.scene(scene)
    return () => {
      delete window.applyDesignVersion
      delete window.applyDesign
      delete window.jump
      delete window.selectNetwork
      delete window.setCopy
    }
  }, [scene, revision])

  function pick(event) {
    if (!copy.editing) return
    event.preventDefault()
    event.stopPropagation()
    const target = event.target.closest('[data-copy]') || event.target.closest('button')?.querySelector('[data-copy]')
    const original = target?.dataset.copy
    if (original) studio.pick(original)
  }
  function text(original) {
    return <span data-copy={original}>
      {Object.hasOwn(copy.changes, original) ? copy.changes[original] : original}
    </span>
  }

  return <NetworkProvider request={network.request}>
    <PreviewForm key={scene + revision} editing={copy.editing}
      {...{ store, scene, revision, navigate, reset, resetError, text, pick }} />
  </NetworkProvider>
}

function mount(store, studio, initial) {
  const start = initial || location.hash.slice(1)
  createRoot(document.getElementById('root')).render(<Preview {...{ store, studio, start }} />)
}

let page = initialPage
const studio = window.parent !== window && new URLSearchParams(location.search).has('studio')
  && typeof parent.register === 'function' ? parent : null

mount({
  read: () => page,
  write: value => { page = value },
  reset: () => { page = initialPage }
}, studio, studio?.register(groups))
