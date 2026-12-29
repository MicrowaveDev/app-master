import React, { useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createMockReact } from '@microwavedev/app-master/react'
import './reader.css'

const { useNetwork, NetworkProvider, useSave, useAction } = createMockReact(React)
export const initialPage = 86
const total = 312
const screens = { book: 'Книга', edit: 'Изменить закладку', saved: 'Закладка сохранена' }
export const groups = [['Чтение', screens]]
const valid = n => Number.isInteger(n) && n >= 1 && n <= total

function Reader({ store, studio, start }) {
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
    window.jump = reset
    window.selectNetwork = network.select
    window.setCopy = (changes, editing) => setCopy({ changes, editing })
    studio.networkChanged(network.mode)
    studio.scene(scene)
    return () => {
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
    <main className="reader" data-scene={scene} data-editing={copy.editing}
      onClickCapture={pick}>
      <header><strong>{text('Полка')}</strong>
        <button id="reset" data-review-id="reset" onClick={() => reset('book')}>{text('Сбросить пример')}</button>
      </header>
      {resetError && <p role="alert">Не удалось сбросить закладку. Проверьте доступ к хранилищу.</p>}
      <Bookmark key={scene + revision} {...{ store, scene, navigate, text }} />
    </main>
  </NetworkProvider>
}

function Bookmark({ store, scene, navigate, text }) {
  const [page] = useState(() => {
    try {
      const n = store.read()
      return valid(n) ? n : null
    } catch {
      return null
    }
  })
  const [draft, change] = useState(String(page ?? ''))
  const [invalid, warn] = useState(false)
  const { busy, run, error } = useAction('Не удалось сохранить закладку. Повторите попытку.')
  const save = useSave()
  const editing = scene === 'edit'

  function submit(event) {
    event.preventDefault()
    const value = Number(draft)
    if (!/^\d+$/.test(draft) || !valid(value)) {
      warn(true)
      event.currentTarget.elements.page.focus()
      return
    }
    run(save(() => {
      store.write(value)
      navigate('saved')
    }))
  }

  if (page === null) return <p role="alert">Не удалось прочитать закладку. Проверьте доступ к хранилищу и сбросьте пример.</p>
  return <>
    <section data-review-id="book">
      <div className="cover" aria-hidden="true"><i /></div>
      <div><small>{text('Сейчас читаю')}</small>
        <h1 id="title" data-review-id="title">{text('Северный свет')}</h1>
        <p>{text('Мира Озёрная')}</p>
      </div>
    </section>
    <div className="progress">
      <div><span id="position">Страница {page} из {total}</span><b>{Math.round(page / total * 100)}%</b></div>
      <progress aria-label="Прочитано" value={page} max={total} />
    </div>
    {editing ? <form onSubmit={submit} noValidate>
      <label id="question" data-review-id="question" htmlFor="page">{text('На какой странице остановились?')}</label>
      <input id="page" data-review-id="page" name="page" inputMode="numeric" required value={draft} disabled={busy}
        aria-invalid={invalid} aria-describedby="hint"
        onChange={e => { change(e.target.value); warn(false) }} />
      <p id="hint" role={invalid ? 'alert' : undefined}>
        {invalid ? 'Введите целое число от 1 до 312.' : 'От 1 до 312'}
      </p>
      {error && !invalid && <p role="alert">{text(error)}</p>}
      <button id="save" data-review-id="save" className="primary" disabled={busy}>
        {text(busy ? 'Сохраняем…' : error ? 'Повторить' : 'Сохранить закладку')}
      </button>
      <button id="cancel" data-review-id="cancel" type="button" disabled={busy} onClick={() => navigate('book')}>{text('Отмена')}</button>
    </form> : <>
      {scene === 'saved' && <p id="confirmation" data-review-id="confirmation" role="status">{text('Закладка сохранена')}</p>}
      <button id="edit" data-review-id="edit" className="primary" onClick={() => navigate('edit')}>
        {text('Изменить закладку')}
      </button>
    </>}
  </>
}

export function mount(store, studio, initial) {
  const start = initial || location.hash.slice(1)
  createRoot(document.getElementById('root')).render(<Reader {...{ store, studio, start }} />)
}
