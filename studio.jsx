import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Comparison, DesignBar, Recovery } from './design.jsx'
import {
  applyDesign, choiceKey, chosen, designFile, invalidateDesign, link, phases, historyGroups, resolve, versions, versionDate,
  readDecisions, readDesign, readLink, recordChoice, scope, selection, validateDesign,
} from './design.js'
import { screenIndex, screenFilters, stepScreen } from './review.js'
import {
  maxBytes,
  serialize,
  readFeedback,
  validateRevision,
  approval,
  status,
  invalidate,
} from './studio-state.js'

function icon(path) {
  return function Icon({ size = 18 }) {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    )
  }
}
const PanelsTopLeft = icon('M3 4H21V20H3ZM3 9H21M9 9V20')
const Monitor = icon('M2 3H22V17H2ZM12 17V21M8 21H16')
const Smartphone = icon('M6 2H18V22H6ZM11 18H13')
const PencilLine = icon('M3 21L4 16L17 3L21 7L8 20ZM14 21H21')
const MessageSquare = icon('M3 4H21V17H9L3 21Z')
const X = icon('M5 5L19 19M5 19L19 5')
const Download = icon('M12 3V16M6 10L12 16L18 10M3 16V21H21V16')
const Upload = icon('M12 16V3M6 9L12 3L18 9M3 16V21H21V16')
const ChevronLeft = icon('M15 5L8 12L15 19')
const ChevronRight = icon('M9 5L16 12L9 19')
const RotateCcw = icon('M3 4V10H9M3 10A9 9 0 1 1 5 18')
const Undo2 = icon('M9 4L3 10L9 16M3 10H15Q21 10 21 16V20')
const Share2 = icon('M9 15L15 9M11 6L14 3A5 5 0 0 1 21 10L18 13M6 11L3 14A5 5 0 0 0 10 21L13 18')

const attributes = { review: 'data-review-id', test: 'data-testid', id: 'id' }
function locate(doc, target) {
  const index = target.indexOf(':')
  const type = target.slice(0, index),
    value = target.slice(index + 1)
  if (type === 'path') {
    if (!/^\d+(?:\.\d+)*$/.test(value)) return
    return value.split('.').reduce((el, i) => el?.children[i], doc.documentElement)
  }
  const matches = doc.querySelectorAll('[' + attributes[type] + '="' + CSS.escape(value) + '"]')
  if (matches.length === 1) return matches[0]
}
function identify(node) {
  for (let el = node; el; el = el.parentElement) {
    for (const [type, attr] of Object.entries(attributes)) {
      const value = el.getAttribute(attr)
      if (!value || el === node.ownerDocument.body || el === node.ownerDocument.documentElement) continue
      if (type === 'id' && el !== node) continue
      const target = type + ':' + value
      if (locate(node.ownerDocument, target) === el) return target
    }
  }
  const path = []
  for (let el = node; el.parentElement; el = el.parentElement)
    path.unshift(Array.prototype.indexOf.call(el.parentElement.children, el))
  return 'path:' + path.join('.')
}

export function ReviewStudio(props) {
  const { project, revision, title, storageKey, src, srcDoc } = props
  validateRevision(revision)
  if (!project || !title || !storageKey || (!src && !srcDoc) || (src && srcDoc))
    throw new TypeError('Expected project, title, storageKey and one preview source')
  return <Shell key={JSON.stringify([project, revision, storageKey, src, props.designVariants])} {...props} />
}

function Shell({
  project,
  revision,
  title,
  storageKey: baseKey,
  designVariants: config,
  srcDoc,
  src,
  fileName = 'feedback.json',
  network: hasNetwork = true,
  allowApproval = true,
  feedbackLabel = title,
  filters,
}) {
  const storageKey = config ? 'review-studio.design.' + JSON.stringify([project, baseKey, revision]) : baseKey
  const [values, setValues] = useState({})
  const [comparison, setComparison] = useState()
  const [unavailable, setUnavailable] = useState(false)
  const [warning, warn] = useState('')
  const opener = useRef()
  const reviewNext = useRef()
  const keyFor = screen => scope(config, screen, values)
  const frame = useRef(),
    dialog = useRef(),
    input = useRef()
  const [groups, groupsSet] = useState([]),
    [id, setId] = useState(''),
    [panel, setPanel] = useState(''),
    [edit, setEdit] = useState(false),
    [word, setWord] = useState(''),
    [draft, setDraft] = useState(''),
    [width, size] = useState('100%'),
    [q, search] = useState(''),
    [info, say] = useState('')
  const [network, setNetwork] = useState('instant')
  const [picking, setPicking] = useState(false),
    [target, setTarget] = useState('')
  const [storageBlocked, block] = useState(false),
    [saved, setSaved] = useState(true)
  const [records, setData] = useState(() => Object.create(null))
  const [decisions, setMarks] = useState({}),
    [marksBlocked, blockMarks] = useState(false)
  const marksKey = 'review-studio.approvals.' + JSON.stringify([project, storageKey])
  const [filter, setFilter] = useState('')
  const { titles, ids: keys } = screenIndex(groups)
  function projectScreens(all) {
    if (!config) return all
    const result = Object.create(null)
    for (const screen of keys) {
      const key = keyFor(screen)
      if (Object.hasOwn(all, key)) result[screen] = all[key]
    }
    return result
  }
  const data = projectScreens(records)
  const marks = projectScreens(decisions)
  const options = screenFilters(keys, filters)
  const active = options.find(item => item.label === filter && item.ids.includes(id))
  const variant = active?.variants?.find(item => item.ids.includes(id))
  const visible = variant?.ids ?? active?.ids ?? keys
  const i = visible.indexOf(id)
  const matches = groups.map(([name, entries]) => [name, Object.keys(entries).filter(k =>
    visible.includes(k) && (name + ' ' + titles[k] + ' ' + k).toLowerCase().includes(q.trim().toLowerCase()),
  )])
  function choose(item, subset) {
    const ids = subset?.ids ?? item?.ids ?? keys
    if (!ids.includes(id)) {
      const preview = win()
      if (preview.selectScreen) {
        if (preview.selectScreen(ids[0]) === false) return
      } else preview.jump(ids[0])
    }
    setFilter(item?.label ?? '')
  }
  const current = data[id] || {},
    changes = current.changes || {},
    comments = current.comments || []
  const decisionsVisible = () => allowApproval && !storageBlocked && !conflict && saved && !marksBlocked
  const screenStatus = key => status(marks[key], revision, data[key])
  const win = () => frame.current?.contentWindow
  const timer = useRef()
  function tell(s) {
    say(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => say(''), 3500)
  }
  function writeURL(next, spec, push = false) {
    const url = link(location.href, config, next, spec)
    if (push) history.pushState({ comparison: true }, '', url)
    else history.replaceState(history.state, '', url)
  }
  function change(next) {
    if (!applyDesign(win(), config, id, next)) {
      warn('Макет отклонил изменение. Текущий вариант сохранён.')
      return
    }
    setValues(next)
    warn('')
    writeURL(next)
  }
  function compare(spec) {
    opener.current = document.activeElement
    setComparison(spec)
    writeURL(values, spec, true)
  }
  function reviewOption(option) {
    const next = { ...values, [comparison.group]: option }
    if (!applyDesign(win(), config, id, next)) return false
    if (history.state?.comparison) {
      reviewNext.current = next
      history.back()
    } else {
      setValues(next)
      setComparison(undefined)
      writeURL(next)
      open('notes')
    }
    return true
  }
  function leave() {
    if (history.state?.comparison) history.back()
    else {
      setComparison(undefined)
      writeURL(values)
    }
  }
  useEffect(() => {
    if (!config) return
    if (!comparison) {
      opener.current?.focus()
      opener.current = undefined
    }
    const restore = () => {
      // A forward entry can reference another design while a picker or modal
      // still owns a draft. Keep its original screen, values and target together.
      if (id && (panel || edit || picking || target)) {
        const url = new URL(location.href)
        url.hash = id
        history.replaceState(null, '', link(url, config, values))
        return
      }
      if (location.hash.slice(1) !== id) return
      if (reviewNext.current) {
        setValues(reviewNext.current)
        writeURL(reviewNext.current)
        reviewNext.current = undefined
        setComparison(undefined)
        open('notes')
        return
      }
      const next = readLink(location.href, config, id)
      if (!next.unavailable && applyDesign(win(), config, id, next.values)) {
        setUnavailable(false)
        setValues(next.values)
        setComparison(next.comparison)
      } else if (next.unavailable || Object.values(selection(config, id, next.values)).some(v => v.includes('@'))) {
        setValues(next.values)
        setUnavailable(true)
        setComparison(undefined)
      } else writeURL(values, comparison)
    }
    const escape = e => {
      if (comparison && !e.defaultPrevented && e.key === 'Escape' && !e.target.closest?.('.am-picker')) leave()
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('popstate', restore)
      window.removeEventListener('keydown', escape)
    }
  }, [config, comparison, id, values, panel, edit, picking, target])
  function commit(value) {
    const next = { ...records }
    if (value.note || Object.keys(value.changes || {}).length || value.comments?.length) next[keyFor(id)] = value
    else delete next[keyFor(id)]
    return persist(next, keyFor(id))
  }
  // Storage events arrive asynchronously. Recheck the raw value synchronously before writing,
  // including after a blocking owner confirmation or an asynchronous file read.
  const baseline = useRef(null)
  const [conflict, setConflict] = useState(false)
  const conflicted = useRef(false)
  function currentStorage() {
    if (conflicted.current || storageBlocked) return false
    try {
      if (localStorage.getItem(storageKey) === baseline.current) return true
      conflicted.current = true
      setConflict(true)
    } catch {
      block(true)
    }
    return false
  }
  useLayoutEffect(() => {
    function sync(event) {
      if (!registry.current.length) return
      if (event.key === storageKey || event.key === null) currentStorage()
      if (event.key === marksKey || event.key === null) {
        try {
          setMarks(readDecisions(localStorage.getItem(marksKey), config, registry.current))
        } catch {
          blockMarks(true)
        }
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [storageKey, marksKey, storageBlocked])
  function updateMarks(transform) {
    if (marksBlocked || !currentStorage()) return false
    try {
      const previous = readDecisions(localStorage.getItem(marksKey), config, registry.current)
      const next = transform(previous)
      if (Object.keys(next).length) localStorage.setItem(marksKey, JSON.stringify(next))
      setMarks(next)
      return true
    } catch {
      blockMarks(true)
      return false
    }
  }
  function persist(next, screenId) {
    try {
      const local = config ? designFile(project, revision, next) : serialize(project, next).local
      const checked = config ? readDesign(local, project, revision, config, keys)
        : readFeedback(local, { project, ids: keys }, true)
      const cleared = updateMarks(previous => config ? invalidateDesign(previous, screenId) : invalidate(previous, screenId))
      if (config && !cleared) setSaved(false)
      else if (currentStorage()) {
        try {
          localStorage.setItem(storageKey, local)
          baseline.current = local
          setSaved(true)
        } catch {
          setSaved(false)
        }
      }
      setData(checked)
      return true
    } catch (error) {
      tell(
        error instanceof RangeError
          ? 'Лимит 500 000 байт. Последнее изменение не применено. Сократите правки.'
          : 'Не удалось применить правку. Проверьте текст.',
      )
      return false
    }
  }
  function open(name) {
    search('')
    say('')
    setPanel(name)
  }
  function jump(k) {
    if (!Object.hasOwn(titles, k)) return
    setPanel('')
    setEdit(false)
    setPicking(false)
    setTarget('')
    win()?.jump(k)
  }
  // register and scene may both run before React flushes the first update.
  const registry = useRef([]),
    latest = useRef(records)
  useLayoutEffect(() => {
    latest.current = records
  }, [records])
  useLayoutEffect(() => {
    const previous = {}
    const bridge = {
      register(entries) {
        const { ids } = screenIndex(entries)
        if (!ids.length) return
        if (config) validateDesign(config, ids)
        const first = !registry.current.length
        registry.current = ids
        if (first) {
          try {
            const raw = localStorage.getItem(storageKey)
            baseline.current = raw
            if (raw !== null) {
              latest.current = config ? readDesign(raw, project, revision, config, ids) : readFeedback(raw, { project, ids }, true)
              setData(latest.current)
            }
          } catch {
            block(true)
          }
          try {
            setMarks(readDecisions(localStorage.getItem(marksKey), config, registry.current))
          } catch {
            blockMarks(true)
          }
        }
        groupsSet(entries)
        return location.hash.slice(1)
      },
      networkChanged: setNetwork,
      scene(k) {
        if (!registry.current.includes(k)) return
        setFilter(previous => screenFilters(registry.current, filters)
          .some(item => item.label === previous && item.ids.includes(k)) ? previous : '')
        setId(k)
        setEdit(false)
        setPicking(false)
        setTarget('')
        setPanel('')
        const same = location.hash === '#' + k
        if (!same) history.replaceState(null, '', '#' + k)
        let next = values
        if (config) {
          const restored = readLink(location.href, config, k)
          next = restored.values
          let spec = same ? restored.comparison : undefined
          setUnavailable(false)
          if ((same && restored.unavailable) || !applyDesign(win(), config, k, next)) {
            if ((same && restored.unavailable) || Object.values(selection(config, k, next)).some(value => value.includes('@'))) {
              setValues(next)
              setComparison(undefined)
              setUnavailable(true)
              return
            }
            next = Object.fromEntries(config.groups.map(g => [g.id, g.baseline]))
            spec = undefined
            warn('Вариант недоступен. Используется исходный макет.')
            if (!applyDesign(win(), config, k, next)) {
              setId('')
              setComparison(undefined)
              warn('Макет не поддерживает варианты. Проверьте applyDesign и перезагрузите страницу.')
              return
            }
          } else warn('')
          setValues(next)
          setComparison(spec)
          writeURL(next, spec)
        }
        win()?.setCopy?.(latest.current[scope(config, k, next)]?.changes || {}, false)
      },
      pick(k) {
        setWord(k)
        setDraft(Object.hasOwn(changes, k) ? changes[k] : k)
        open('copy')
      },
      exitEdit() {
        setEdit(false)
      },
    }
    for (const [key, value] of Object.entries(bridge)) {
      previous[key] = window[key]
      window[key] = value
    }
    return () => {
      for (const key of Object.keys(bridge))
        if (window[key] === bridge[key]) {
          if (previous[key] === undefined) delete window[key]
          else window[key] = previous[key]
        }
    }
  })
  useLayoutEffect(() => {
    if (srcDoc) frame.current.srcdoc = srcDoc
    else frame.current.src = src
  }, [srcDoc, src])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!keys.length) return
    const hashChange = () => {
      let k = location.hash.slice(1)
      if (k !== id && Object.hasOwn(titles, k)) jump(k)
    }
    window.addEventListener('hashchange', hashChange)
    return () => window.removeEventListener('hashchange', hashChange)
  }, [groups, id])
  useEffect(() => {
    win()?.setCopy?.(changes, edit)
  }, [records, values, id, edit])
  useEffect(() => {
    let d = dialog.current
    if (panel) {
      d.showModal()
      d.scrollTop = 0
      if (panel !== 'notes') d.querySelector('input:not([type=file]),textarea')?.focus()
    } else d.close()
  }, [panel])
  useLayoutEffect(() => {
    if (!picking) return
    const child = win()
    function intercept(event) {
      if (event.type === 'keydown') {
        if (event.key === 'Escape') {
          setPicking(false)
          return
        }
        if (event.key === 'Tab') return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.type !== 'click' && !(event.type === 'keydown' && ['Enter', ' '].includes(event.key))) return
      if (!event.target.parentElement) return
      setTarget(identify(event.target))
      setPicking(false)
      setDraft('')
      open('comment')
    }
    const events = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'submit', 'keydown']
    for (const type of events) child.addEventListener(type, intercept, true)
    return () => {
      for (const type of events) child.removeEventListener(type, intercept, true)
    }
  }, [picking])
  useLayoutEffect(() => {
    if (!target) return
    const el = locate(frame.current.contentDocument, target)
    if (!el) return
    el.scrollIntoView({ block: 'center', inline: 'nearest' })
    const style = el.style,
      old = style.outline,
      offset = style.outlineOffset
    style.outline = '3px solid #ff6438'
    style.outlineOffset = '-3px'
    return () => {
      style.outline = old
      style.outlineOffset = offset
    }
  }, [target])
  function showComment(entry) {
    if (!locate(frame.current.contentDocument, entry.target)) {
      tell('Элемент не найден. Проверьте состояние экрана.')
      return
    }
    setTarget(entry.target)
    setPanel('')
  }
  function addComment() {
    const entry = {
      id: crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-'),
      target,
      text: draft.trim(),
    }
    if (commit({ ...current, comments: [...comments, entry] })) {
      setTarget('')
      open('notes')
    }
  }
  const selected = config && chosen(decisions[choiceKey(id)], keyFor(id), revision, current)
  function decide() {
    const verb = selected ? 'отзываю выбор' : 'выбираю вариант'
    if (currentStorage() && confirm(
      'Я владелец и ' + verb + ' для ' + project + ' · ' + revision + ' · ' + keyFor(id) +
      '. Это локальное решение о дизайне. Утверждение экрана не изменится.'
    )) updateMarks(previous => recordChoice(previous, keyFor(id), revision, current, selected))
  }
  function approve() {
    if (!currentStorage()) return
    if (
      confirm(
        'Я владелец и утверждаю экран «' +
          titles[id] +
          '» (' +
          id +
          '), версия ' +
          revision +
          ' для ' +
          project + (config ? ' · ' + keyFor(id) : '') +
          '. Отметка сохранится только в этом браузере.',
      )
    )
      updateMarks((previous) => ({ ...previous, [keyFor(id)]: approval(revision, current) }))
  }
  function replace(k, v) {
    const copy = { ...changes, [k]: v }
    if (!v || v === k) delete copy[k]
    return commit({ ...current, changes: copy })
  }
  const mode = (on) => {
    setPanel('')
    setEdit(on)
  }
  const step = (dir) => jump(stepScreen(visible, id, dir))
  function download() {
    const file = config ? designFile(project, revision, records) : serialize(project, data).file
    saveFile(file, fileName)
  }
  function saveFile(file, name) {
    const blob = new Blob([file], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  async function upload(e) {
    try {
      const file = e.target.files[0]
      if (!file) return
      if (file.size > maxBytes) throw Error()
      const raw = await file.text()
      const next = config ? readDesign(raw, project, revision, config, keys) : readFeedback(raw, { project, ids: keys })
      if (
        (Object.keys(records).length || Object.keys(decisions).length) &&
        !confirm('Заменить текущие правки загруженными и сбросить статусы всех экранов?')
      )
        return
      if (persist(next)) tell('Правки загружены')
    } catch {
      tell('Выберите файл правок ' + feedbackLabel)
    } finally {
      e.target.value = ''
    }
  }
  const close = () => {
    setPanel('')
    setTarget('')
  }
  return (
    <div className="am-studio">
      {unavailable && <Recovery key={id} config={config} values={values} screen={id} retry={next => {
        if (!applyDesign(win(),config,id,next)) return false
        setValues(next)
        setUnavailable(false)
        warn('')
        writeURL(next)
        return true
      }} />}
      <header inert={i < 0 || !!comparison || unavailable} style={unavailable ? {display:'none'} : undefined}>
        {picking || target ? (
          <>
            <b>{picking ? 'Выберите элемент в макете' : 'Элемент выделен'}</b>
            <button
              onClick={() => {
                setPicking(false)
                setTarget('')
                open('notes')
              }}
            >
              {picking ? 'Отмена' : 'К правкам'}
            </button>
          </>
        ) : edit ? (
          <>
            <b>Выберите текст в макете</b>
            <button onClick={() => mode(false)}>Готово</button>
          </>
        ) : (
          <>
            <button
              className="index"
              disabled={!keys.length}
              onClick={() => open('index')}
              aria-label="Все экраны"
            >
              <PanelsTopLeft size={17} />
              <span>Макеты</span>
              <em>
                {i + 1} / {visible.length}
              </em>
            </button>
            {options.length > 0 && (
              <div className="filters">
                <select aria-label="Фильтр макетов" value={active?.label ?? ''}
                  onChange={e => choose(options.find(item => item.label === e.target.value))}>
                  <option value="">Все</option>
                  {options.map(item => <option key={item.label}>{item.label}</option>)}
                </select>
                {variant && (
                  <select aria-label="Вариант макета" value={variant.label}
                    onChange={e => choose(active, active.variants.find(item => item.label === e.target.value))}>
                    {active.variants.map(item => <option key={item.label}>{item.label}</option>)}
                  </select>
                )}
              </div>
            )}
            <div className="control">
              <button title="Предыдущий экран" onClick={() => step(-1)}>
                <ChevronLeft size={18} />
              </button>
              <button className="scene" onClick={() => open('index')}>
                {titles[id]}
              </button>
              <button title="Следующий экран" onClick={() => step(1)}>
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="control">
              <button
                className="wide"
                title="По ширине окна"
                aria-pressed={width === '100%'}
                onClick={() => size('100%')}
              >
                <Monitor size={17} />
              </button>
              <button
                className="wide"
                title="Телефон · 390 px"
                aria-pressed={width === '390px'}
                onClick={() => size('390px')}
              >
                <Smartphone size={17} />
              </button>
              <button title="Изменить текст" onClick={() => mode(true)}>
                <PencilLine size={17} />
              </button>
              <button className="notes" onClick={() => open('notes')} title="Заметки и правки">
                <MessageSquare size={16} />
                <span>Правки</span>
                {storageBlocked || conflict || !saved ? (
                  <b aria-label="Правки не сохраняются">!</b>
                ) : (
                  Object.keys(data).length || ''
                )}
              </button>
            </div>
          </>
        )}
      </header>
      {warning && <div role="alert">{warning}</div>}
      {config && !unavailable && id && !edit && !target && !picking && <div inert={!!comparison}>
        <DesignBar {...{ config, values, change, compare }} screen={id} />
      </div>}
      {comparison && <Comparison title={titles[id]} {...{ config, values, src, srcDoc }} screen={id} spec={comparison} review={reviewOption}
        update={spec => { setComparison(spec); writeURL(values, spec) }} close={leave} />}
      <iframe inert={!!comparison || unavailable} title={title} ref={frame} style={{ width, visibility: unavailable ? "hidden" : undefined }} />
      <dialog
        aria-labelledby="am-studio-heading"
        ref={dialog}
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close()
        }}
      >
        <div className="body">
          <div className="between">
            <h2 id="am-studio-heading">
              {panel === 'comment'
                ? 'Комментарий к элементу'
                : panel === 'index'
                  ? variant?.label ?? active?.label ?? 'Все экраны'
                  : panel === 'copy'
                    ? 'Изменить текст'
                    : 'Правки'}
            </h2>
            <button aria-label="Закрыть" onClick={close}>
              <X size={20} />
            </button>
          </div>
          {info && (
            <p className="notice" role="status">
              {info}
            </p>
          )}
          {conflict && (
            <p role="alert">
              Правки изменены в другой вкладке. Эта вкладка больше не сохраняет изменения и утверждения.
              Скачайте JSON в разделе «Правки», затем обновите страницу.
            </p>
          )}
          {storageBlocked && (
            <p role="alert">
              Не удалось прочитать сохранённые правки. Исходные данные не изменены. Новые правки останутся в
              памяти до закрытия страницы. Скачайте JSON в разделе «Правки».
            </p>
          )}
          {panel === 'index' && (
            <>
              <p>
                Интерактивный прототип. Все операции демонстрационные. Выбор экрана начинает пример заново.{' '}
                {hasNetwork && 'Настройка сети действует со следующей загрузки.'} Перезапуск сохраняет заметки
                и правки.
              </p>
              {hasNetwork && (
                <label className="network">
                  Сеть
                  <select value={network} onChange={(e) => win().selectNetwork(e.target.value)}>
                    <option value="instant">Мгновенно</option>
                    <option value="normal">Обычная</option>
                    <option value="slow">Медленная</option>
                    <option value="very-slow">Очень медленная</option>
                    <option value="error">Ошибка один раз</option>
                  </select>
                </label>
              )}
              <button className="restart" onClick={() => jump(id)}>
                <RotateCcw size={16} /> Начать экран заново
              </button>
              <input
                placeholder="Найти экран"
                type="search"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {decisionsVisible() && Object.keys(marks).length > 0 && (
                <p>Утверждено {keys.filter(k => screenStatus(k) === 'Утверждено').length} из {keys.length}</p>
              )}
              {matches.map(([name, list]) => {
                return list.length ? (
                  <section key={name}>
                    <h3>{name}</h3>
                    {list.map((k) => (
                      <button
                        className="line"
                        key={k}
                        aria-current={id === k ? 'page' : undefined}
                        onClick={() => jump(k)}
                      >
                        <em>{visible.indexOf(k) + 1}</em>
                        <span>
                          {titles[k]}
                          {decisionsVisible() && (marks[k] || data[k]) && <small>{screenStatus(k)}</small>}
                        </span>
                        {data[k] && <MessageSquare size={15} />}
                      </button>
                    ))}
                  </section>
                ) : null
              })}
              {!matches.some(([, list]) => list.length) && <p>Нет совпадений</p>}
            </>
          )}
          {panel === 'copy' && (
            <>
              <p>{titles[id]} · одинаковые надписи на этом экране изменятся вместе.</p>
              <blockquote>{word}</blockquote>
              <textarea
                aria-label="Новая надпись"
                maxLength="400"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <div className="between">
                <button
                  onClick={() => {
                    replace(word, '')
                    mode(false)
                  }}
                >
                  Вернуть исходный
                </button>
                <button
                  className="save"
                  disabled={!draft.trim()}
                  onClick={() => {
                    if (replace(word, draft.trim())) mode(false)
                  }}
                >
                  Применить
                </button>
              </div>
            </>
          )}
          {panel === 'comment' && (
            <>
              <p>
                {titles[id]} · {target}
              </p>
              <textarea
                aria-label="Комментарий"
                value={draft}
                maxLength={3000}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button className="save" disabled={!draft.trim()} onClick={addComment}>
                Добавить комментарий
              </button>
            </>
          )}
          {panel === 'notes' && (
            <>
              <h3>{titles[id]}</h3>
              {config && <DesignHistory {...{ config, decisions, records, revision }} current={keyFor(id)}
                download={() => saveFile(JSON.stringify({ project, revision, groups: historyGroups(config),
                  decisions, feedback: records }, null, 2), 'design-history.json')} />}
              {config && Object.keys(selection(config, id, values)).length > 0 && (
                <div className="decision">
                  <p>{decisionsVisible() && selected ? 'Вариант выбран владельцем' : 'Выбор дизайна'}</p>
                  <small>Локально для этой комбинации и версии. Утверждение экрана — отдельный шаг.</small>
                  <button disabled={!decisionsVisible()} onClick={decide}>
                    {selected ? 'Отозвать выбор' : 'Выбрать вариант'}
                  </button>
                </div>
              )}
              {!allowApproval ? (
                <p>Для утверждения откройте готовую сборку</p>
              ) : (
                <div className="decision">
                  <p>
                    Версия {revision} ·{' '}
                    {storageBlocked || conflict || !saved || marksBlocked
                      ? 'Статус недоступен'
                      : status(marks[id], revision, current)}
                  </p>
                  {marksBlocked && (
                    <p role="alert">
                      Не удалось прочитать или сохранить статус. Проверьте хранилище браузера.
                    </p>
                  )}
                  {!storageBlocked && !conflict && saved && !marksBlocked && (
                    <>
                      <small>Локальная отметка в этом браузере. Личность владельца не проверяется.</small>
                      <div className="actions">
                        {status(marks[id], revision, current) === 'Утверждено' ? (
                          <button onClick={() => updateMarks((previous) => invalidate(previous, keyFor(id)))}>
                            Отозвать утверждение
                          </button>
                        ) : (
                          <>
                            <button onClick={approve}>Утвердить версию</button>
                            {data[id] &&
                              status(marks[id], revision, current) !== 'Исправлено, на проверке' && (
                                <button
                                  onClick={() =>
                                    updateMarks((previous) => ({
                                      ...previous,
                                      [keyFor(id)]: { ...approval(revision, current), fixed: true },
                                    }))
                                  }
                                >
                                  Отметить исправленным
                                </button>
                              )}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
              <label htmlFor="am-studio-note">Заметка</label>
              <textarea
                id="am-studio-note"
                value={current.note || ''}
                maxLength="3000"
                onChange={(e) => commit({ ...current, note: e.target.value })}
                placeholder="Что изменить на этом экране?"
                aria-label="Заметка"
              />
              {!storageBlocked && !conflict && (
                <p>
                  {saved
                    ? 'Изменения хранятся только в этом браузере. Для передачи скачайте файл.'
                    : 'Хранилище недоступно. Скачайте файл до закрытия страницы.'}
                </p>
              )}
              <button
                className="line"
                onClick={() => {
                  close()
                  setPicking(true)
                }}
              >
                <MessageSquare size={17} />
                Комментировать элемент
              </button>
              {comments.map((entry) => (
                <div key={entry.id} className="comment">
                  <button className="line" onClick={() => showComment(entry)}>
                    <span>
                      {entry.text}
                      <small>Показать · {entry.target}</small>
                    </span>
                  </button>
                  <button
                    aria-label="Удалить комментарий"
                    onClick={() =>
                      commit({ ...current, comments: comments.filter((c) => c.id !== entry.id) })
                    }
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              <button className="line" onClick={() => mode(true)}>
                <PencilLine size={17} />
                Изменить надпись на экране
              </button>
              {Object.entries(changes).map(([k, v]) => (
                <button className="line" key={k} title="Отменить правку" onClick={() => replace(k, '')}>
                  <Undo2 size={16} />
                  <span>
                    <s>{k}</s>　{v}
                  </span>
                </button>
              ))}
              <button
                className="line"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href)
                    tell('Ссылка на экран скопирована')
                  } catch {
                    prompt('Ссылка на экран', location.href)
                  }
                }}
              >
                <Share2 size={17} />
                Ссылка на экран без правок
              </button>
              <h3>Все замечания · {Object.keys(data).length}</h3>
              {Object.keys(data).map((k) => (
                <button className="line" key={k} onClick={() => jump(k)}>
                  {titles[k]}
                  <em>{data[k].note?.slice(0, 35) || data[k].comments?.[0].text.slice(0, 35) || 'Текст'}</em>
                </button>
              ))}
              <div className="between">
                <button onClick={() => input.current.click()}>
                  <Upload size={16} /> Загрузить
                </button>
                <input type="file" accept=".json" hidden ref={input} onChange={upload} />
                <button className="save" disabled={!conflict && !Object.keys(records).length} onClick={download}>
                  <Download size={16} />
                  Скачать JSON
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </div>
  )
}

function DesignHistory({ config, decisions, records, revision, current, download }) {
  const keys = new Set([...Object.keys(records), ...Object.keys(decisions).filter(k => !k.startsWith('choice:'))])
  const choices = Object.entries(decisions).filter(([k]) => k.startsWith('choice:')).map(([, mark]) => mark)
  function label(key) {
    const [screen, pairs] = JSON.parse(key)
    return [screen, ...pairs.map(([group, option]) => {
      const g = config.groups.find(g => g.id === group)
      return g.label + ' — ' + resolve(g,option).label
    })].join(' · ')
  }
  return <>
    <p>{label(current)}</p>
    <details>
      <summary>История вариантов · {revision}</summary>
      {config.groups.map(g => <section key={g.id}>
        <h3>{g.label}</h3>
        {g.options.map(o => <div key={o.id}>
          <small>{o.label} · {phases.get(o.status)}</small>
          {o.versions && versions(o).map(v => <small key={v.id}>
            {v.id} · {versionDate(v.at)} · {phases.get(v.status)}{!v.snapshot && ' · Снимок недоступен'}
          </small>)}
        </div>)}
      </section>)}
      {choices.map(mark => <section key={mark.key}>
        <h3>{chosen(mark, mark.key, revision, records[mark.key]) ? 'Выбран' : 'Выбор не действует'}</h3>
        {mark.events.map((event, index) => <small key={index}>
          {event.at} · {event.revoke ? 'Отозван' : 'Выбран'} · {label(event.key)}
        </small>)}
      </section>)}
      {[...keys].map(key => <p key={key}>{label(key)} · {status(decisions[key], revision, records[key])}
        <small>{records[key]?.note}</small>
        {records[key]?.comments?.map(c => <small key={c.id}>{c.target} · {c.text}</small>)}
      </p>)}
      <button onClick={download}>Скачать историю и статусы</button>
    </details>
  </>
}
