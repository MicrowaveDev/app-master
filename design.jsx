import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { applicable, applyDesign, live, phases, sizes, pin, resolve, orderedChoices, versionDate } from './design.js'

function initialPair(group, current) {
  const available = orderedChoices(group).filter(o => o.available && o.status !== 'archived')
  const ids = available.map(o => o.id)
  const candidates = [pin(group,group.baseline), pin(group,current ?? group.baseline),
    ...available.filter(o => o.status === 'proposed').map(o => o.id), ...ids]
  return [...new Set(candidates.filter(id => ids.includes(id)))].slice(0,2)
}

export function DesignBar({ config, screen, values, change, compare }) {
  const [type, setType] = useState('')
  const groups = applicable(config.groups, screen).filter(g => live(g).length > 1 || g.options.some(o => o.versions))
  const g = groups.find(item => item.id === type) ?? groups[0]
  if (!g) return null
  const pair = initialPair(g, values[g.id])
  return <div className="am-tools">
    {groups.length > 1
      ? <StudioSelect label="Тип вариантов" testId="variant-type" value={g.id} options={groups} onChange={setType} />
      : <span>{g.label}</span>}
    <StudioSelect key={g.id} label={g.label} testId={'design-' + g.id} value={pin(g, values[g.id] ?? g.baseline)}
      options={designRows(g).filter(o => o.status !== 'archived' || o.id === values[g.id])}
      onChange={value => change({ ...values, [g.id]: value })} />
    <button aria-label={'Сравнить · ' + g.label} disabled={!pair.length} onClick={() => compare({
      group: g.id, options: pair, pick: true, state: '', width: 0, sync: false,
    })}>Сравнить</button>
  </div>
}

// Keep recovery independent of the inert primary preview. Let the reviewer
// replace several unavailable pins before submitting one atomic request.
export function Recovery({config, screen, values, retry}) {
  const [draft, setDraft] = useState(values)
  const [rejected, reject] = useState(false)
  const groups = applicable(config.groups,screen)
  function submit(next) { reject(!retry(next)) }
  return <div className="am-recovery">
    <strong role="alert">Запрошенный снимок недоступен.</strong>
    <p>Выберите другую версию или вариант.</p>
    {groups.map(g => {
      const current = pin(g,draft[g.id] ?? g.baseline)
      const rows = designRows(g)
      if (!rows.some(o => o.id === current))
        rows.unshift({ id: current, label: current, detail: 'Недоступен', disabled: true })
      return <div key={g.id} className="am-field">{g.label}
        <StudioSelect label={g.label} testId={'recover-' + g.id} value={current} options={rows}
          onChange={value => { reject(false); setDraft({...draft,[g.id]:value}) }} />
      </div>
    })}
    {rejected && <p role="alert">Макет не смог открыть снимок. Попробуйте другой вариант.</p>}
    <button className="save" onClick={() => submit(draft)}>Открыть выбранное</button>
    <button onClick={() => submit(Object.fromEntries(config.groups.map(g => [g.id,g.baseline])))}>
      Открыть исходный макет
    </button>
  </div>
}

// Each preview owns an immediate parent bridge. No sibling can register with
// the main shell through parent, including during startup or navigation.
function Sample({ src, srcDoc, screen, config, values, option, state, windows, full, fullscreen, review, history, index }) {
  const outer = useRef()
  const exit = useRef()
  exit.current = full ? fullscreen : null
  const [scene, setScene] = useState('')
  const [failed, fail] = useState(!option.available)
  useLayoutEffect(() => {
    if (!option.available) return
    const host = outer.current.contentWindow
    const doc = host.document
    doc.body.style.margin = '0'
    const child = doc.createElement('iframe')
    child.title = option.label
    child.style.cssText = 'display:block;border:0;width:100vw;height:100vh'
    let initial = true
    const timeout = setTimeout(() => fail(true), 10000)
    Object.assign(host, {
      register() {
        initial = true
        setScene('')
        return screen
      },
      networkChanged() {}, exitEdit() { exit.current?.() }, pick() {},
      scene(id) {
        clearTimeout(timeout)
        if ((initial && id !== screen) ||
          !applyDesign(child.contentWindow, config, id, values, true, initial ? state : '')) fail(true)
        setScene(id)
        initial = false
      },
    })
    if (srcDoc) child.srcdoc = srcDoc
    else child.src = src
    doc.body.append(child)
    windows.current.set(option.id, child.contentWindow)
    const loading = () => setScene('')
    child.contentWindow.addEventListener('pagehide', loading)
    return () => {
      clearTimeout(timeout)
      windows.current.delete(option.id)
      child.contentWindow?.removeEventListener('pagehide', loading)
      child.remove()
    }
  }, [])
  const away = scene && scene !== screen
  return <>
    <div className="am-caption">
      <b>{String(index+1).padStart(2,'0')}</b>
      <div title={option.label}>{option.label}
        {option.version && <small>{versionDate(option.version.at)} · {phases.get(option.status)}</small>}
      </div>
      {history && <Tool name="history" label={'Версии · ' + option.label} onClick={history} />}
      <Tool name="note" disabled={failed || scene !== screen} onClick={review} label="Правки и выбор" />
      <Tool name={full?'back':'focus'} label={full?'← К сравнению':'На весь экран · ' + option.label} onClick={fullscreen} />
    </div>
    {failed ? <p role="alert">Снимок или состояние недоступны. Смените вариант или начните заново.</p>
      : away && <small>Другой экран. Для правок вернитесь или нажмите «Заново».</small>}
    <iframe ref={outer} title={option.label} inert={failed} style={{ display: failed ? 'none' : undefined }}
      data-testid={'sample-' + option.id} />
  </>
}

export function Comparison({ title, config, screen, values, spec, update, close, review, src, srcDoc }) {
  const group = config.groups.find(g => g.id === spec.group)
  const options = spec.options.map(id => resolve(group,id))
  const states = applicable(config.states, screen)
  const [full, fullscreen] = useState('')
  const [rejected, reject] = useState(false)
  const [focus, setFocus] = useState('')
  const [reset, restart] = useState(0)
  const [available, resize] = useState(innerWidth)
  const windows = useRef(new Map())
  const back = useRef()
  const patch = fields => update({ ...spec, ...fields })
  const width = spec.width || Math.min(390, Math.max(1,available - 16))
  const single = spec.options.length > 1 && available < width * 2 + 56
  const shown = full || (single ? (spec.options.includes(focus) ? focus : spec.options[0]) : '')
  const [menu, setMenu] = useState(null)
  const [notice, tell] = useState('')
  const picker = useRef()
  const canvas = useRef()
  function expand(id) {
    fullscreen(id)
    setFocus(id || full)
    if (!id) requestAnimationFrame(() => {
      const current = canvas.current?.querySelector('[data-testid="panel-' + CSS.escape(full) + '"]')
      current?.querySelector('.am-caption button:last-child')?.focus()
    })
  }
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => tell(''), 2600)
    return () => clearTimeout(timeout)
  }, [notice])
  useLayoutEffect(() => {
    back.current.focus()
    if (spec.pick) setMenu({})
    const measure = () => resize(innerWidth)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  useEffect(() => {
    if (!spec.sync) return
    // Poll document offsets so a reloaded child needs no persistent listener.
    const positions = new WeakMap()
    let handle
    function sync() {
      const frames = [...windows.current.values()].filter(w => w && !w.closed)
      const source = frames.find(w => positions.has(w) && positions.get(w) !== w.scrollY)
      if (source) for (const w of frames) {
        if (w !== source) w.scrollTo({ top: source.scrollY, behavior: 'instant' })
      }
      for (const w of frames) positions.set(w, w.scrollY)
      handle = requestAnimationFrame(sync)
    }
    sync()
    return () => cancelAnimationFrame(handle)
  }, [spec.sync])
  return <div onKeyDown={e => {
    if (e.key === 'Escape' && full && !menu) { e.preventDefault(); expand('') }
  }} data-versioned={options.some(o => o.version)} data-full={!!full} className="am-comparison" role="region" aria-label="Сравнение">
    <div className="am-toolbar">
      <Tool name="back" label="← К макету" onClick={close} buttonRef={back} />
      <strong title={title + ' · ' + group.label}>{title}<span> / {group.label}</span></strong>
      <Tool name="layers" label="Выбрать варианты" buttonRef={picker} onClick={() => setMenu({})}>
        Варианты <b>{options.length}</b><Glyph name="down" />
      </Tool>
      <Tool name="settings" label="Настройки вида" onClick={() => setMenu({settings:true})}>
        <span>{spec.width ? spec.width + ' px' : 'Авто'}</span>
      </Tool>
      <Tool name="reset" label="Заново" onClick={() => { restart(reset + 1); tell('Превью сброшены') }} />
      <Tool name="link" label="Копировать ссылку" onClick={async () => {
        try { await navigator.clipboard.writeText(location.href); tell('Ссылка скопирована') }
        catch { prompt('Ссылка на сравнение', location.href) }
      }}><span>Ссылка</span></Tool>
    </div>
    {menu && <Picker {...{ menu, group, states, spec }} left={picker.current.getBoundingClientRect().left}
      close={() => setMenu(null)} apply={fields => {
        if (!menu.settings) {
          fullscreen('')
          reject(false)
          if (menu.base) setFocus(fields.options[0])
          requestAnimationFrame(() => picker.current?.focus())
        }
        patch(fields)
        setMenu(null)
      }} />}
    {shown && options.length > 1 && <div className="am-switch">
      <Tool name="back" label="Предыдущий вариант" onClick={() => move(-1)} />
      <StudioSelect label="Активный вариант" testId="active-variant" count
        options={options} value={shown} onChange={choose} />
      <Tool name="next" label="Следующий вариант" onClick={() => move(1)} />
    </div>}
    {notice && <div role="status">{notice}</div>}
    {rejected && <div role="alert">Макет отклонил вариант. Выберите другой.</div>}
    <div ref={canvas} className="am-samples" style={{paddingInline: width + 16 > available ? 0 : 8}}>
      {options.map((option,index) => {
        const {id,base} = option
        return <section key={id} data-testid={'panel-' + id} style={{ width }} data-hidden={!!shown && shown !== id}>
          <Sample key={JSON.stringify([spec.state, reset, screen, values])}
            {...{ src, srcDoc, screen, config, option, windows, full, index }} state={spec.state}
            history={option.version && (() => setMenu({ base }))}
            review={() => reject(!review(id))} fullscreen={() => expand(full ? '' : id)}
            values={{ ...values, [group.id]: id }} />
        </section>
      })}
    </div>
  </div>
  function choose(id) {
    setFocus(id)
    if (full) fullscreen(id)
  }
  function move(delta) {
    choose(spec.options[(spec.options.indexOf(shown)+delta+options.length)%options.length])
  }
}

// The cursor is tentative. Only a committed choice changes the visible frame.
export function StudioSelect({ label, testId, options, value, onChange, count = false }) {
  const id = useId()
  const root = useRef()
  const trigger = useRef()
  const list = useRef()
  const selected = options.findIndex(o => o.id === value)
  const enabled = options.flatMap((o,i) => o.disabled ? [] : [i])
  const initial = enabled.includes(selected) ? selected : enabled[0]
  const [cursor, setCursor] = useState(null)
  const open = cursor !== null
  const dismiss = () => setCursor(null)
  function commit(index) {
    if (!enabled.includes(index)) return
    onChange(options[index].id)
    dismiss()
    trigger.current.focus({ preventScroll: true })
  }
  // Keep the list inside its dialog for focus/inert handling. Fixed coordinates
  // let it extend past the dialog's scrolling body without a separate portal.
  useLayoutEffect(() => {
    if (!open) return
    const node = list.current
    function position() {
      const box = trigger.current.getBoundingClientRect()
      const width = Math.min(innerWidth - 16, Math.max(240, box.width + (count ? 80 : 0)))
      const left = count ? (innerWidth-width)/2 : Math.max(8,Math.min(box.left,innerWidth-width-8))
      node.style.width = width + 'px'
      const below = innerHeight - box.bottom - 14
      const above = box.top - 14
      const up = below < Math.min(node.scrollHeight + 2,340) && above > below
      node.style.maxHeight = Math.max(0, Math.min(340, up ? above : below)) + 'px'
      node.style.left = left + 'px'
      node.style.top = up ? 'auto' : box.bottom + 6 + 'px'
      node.style.bottom = up ? innerHeight - box.top + 6 + 'px' : 'auto'
    }
    const scroll = e => { if (!node.contains(e.target)) position() }
    position()
    window.addEventListener('resize',position)
    document.addEventListener('scroll',scroll,true)
    return () => {
      window.removeEventListener('resize',position)
      document.removeEventListener('scroll',scroll,true)
    }
  }, [open,count])
  useLayoutEffect(() => {
    if (open) list.current.children[cursor]?.scrollIntoView({ block: 'nearest' })
  }, [cursor, open])
  useEffect(() => {
    if (!open) return
    const outside = event => {
      if (!root.current?.contains(event.target)) dismiss()
    }
    document.addEventListener('pointerdown', outside, true)
    // Pointer events inside a preview do not bubble out of its iframe.
    window.addEventListener('blur', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('blur', dismiss)
    }
  }, [open])
  function keydown(event) {
    const index = enabled.indexOf(cursor)
    switch (event.key) {
      case 'ArrowDown': setCursor(open ? enabled[index+1] ?? cursor : initial); break
      case 'ArrowUp': setCursor(open ? enabled[index-1] ?? cursor : initial); break
      case 'Home': setCursor(enabled[0]); break
      case 'End': setCursor(enabled.at(-1)); break
      case 'Enter':
      case ' ':
        if (open) commit(cursor)
        else setCursor(initial)
        break
      case 'Escape':
        if (!open) return
        dismiss()
        break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
  }
  const current = options[selected]
  const text = [current?.label, current?.detail].filter(Boolean).join(' · ')
  return <div ref={root} className="am-select">
    <button ref={trigger} type="button" role="combobox" data-testid={testId}
      data-value={value} data-unavailable={!!current?.disabled} disabled={!enabled.length} aria-label={label}
      aria-describedby={id + '-value'} aria-expanded={open}
      aria-controls={open ? id : undefined} aria-haspopup="listbox"
      aria-activedescendant={open ? id + '-' + cursor : undefined}
      onBlur={dismiss} onKeyDown={keydown} onClick={() => {
        trigger.current.focus({ preventScroll: true })
        setCursor(open ? null : initial)
      }}>
      {count && <b>{selected + 1} из {options.length}</b>}
      <span id={id + '-value'} title={text}>
        <span>{current?.label}</span>
        {current?.detail && <small>{current.detail}</small>}
      </span>
      <Glyph name="down" />
    </button>
    {open && <div ref={list} role="listbox" id={id} aria-label={label + " · список"}
      onMouseDown={event => event.preventDefault()}>
      {options.map((option, index) => <div key={option.id} id={id + '-' + index}
        role="option" aria-selected={!option.disabled && index === selected} data-cursor={cursor === index}
        aria-disabled={!!option.disabled} data-value={option.id}
        data-testid={(count ? 'active' : testId) + '-' + option.id} onClick={() => commit(index)}>
        <span>{option.label}{option.detail && <small>{option.detail}{option.at && <> · {versionDate(option.at)}</>}</small>}</span>
        {!option.disabled && index === selected && <Glyph name="check" />}
      </div>)}
    </div>}
  </div>
}

const paths = {
  check:'M5 12l4 4L19 6',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  down:'M6 9l6 6 6-6', back:'M15 5l-7 7 7 7', next:'M9 5l7 7-7 7',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3M6 5h5v4H6zM13 15h5v4h-5z',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  link:'M10 14l4-4M9 8l4-4a5 5 0 0 1 7 7l-4 4M15 16l-4 4a5 5 0 0 1-7-7l4-4',
  focus:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  note:'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5',
  history:'M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l4 2',
  close:'M6 6l12 12M18 6L6 18', search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
}
function Glyph({name}) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}
function Tool({name,label,buttonRef,children,...props}) {
  return <button ref={buttonRef} aria-label={label} title={label} {...props}><Glyph name={name}/>{children}</button>
}
function designRows(group) {
  return orderedChoices(group).map(o => ({
    ...o, disabled: !o.available,
    detail: o.available ? phases.get(o.status) : phases.get(o.status) + ' · Снимок недоступен',
  }))
}
function Picker({ menu, group, states, spec, left, close, apply }) {
  const ref = useRef()
  const [draft, setDraft] = useState(() => menu.base
    ? {...spec,options:spec.options.filter(id => resolve(group,id).base === menu.base)} : spec)
  const [query, search] = useState('')
  const [archive, showArchive] = useState(() => draft.options.some(id => resolve(group,id).status === 'archived'))
  const { settings, base } = menu
  const rows = orderedChoices(group)
  const title = settings ? 'Настройки вида' : base ? 'Версии · ' + group.options.find(o => o.id === base).label : 'Сравнить · ' + group.label
  const filtered = rows.filter(o => (!base || o.base === base) && o.label.toLowerCase().includes(query.trim().toLowerCase()))
  const visible = filtered.filter(o => o.status !== 'archived')
  const archived = filtered.filter(o => o.status === 'archived')
  const selected = draft.options.filter(id => rows.some(o => o.id === id && o.available))
  useLayoutEffect(() => {
    const node = ref.current
    const opener = document.activeElement
    node.showModal()
    node.querySelector('input,[role=combobox]')?.focus()
    return () => { node.close(); opener?.focus() }
  }, [])
  function row(o) {
    const on = selected.includes(o.id)
    return <label className="am-row" key={o.id}>
      <input type="checkbox" aria-label={'В сравнении · ' + o.label} checked={on} disabled={!o.available}
        onChange={() => setDraft({...draft,options:on ? selected.filter(id => id !== o.id) : [...selected,o.id]})} />
      <div>{o.label}{(o.version || o.at) && <small>{versionDate(o.at)}</small>}
        {!o.available && <small>Снимок недоступен</small>}
      </div>
      <small>{phases.get(o.status)}</small>
    </label>
  }
  return <dialog ref={ref} className="am-picker" aria-label={title} style={{left:Math.max(8,Math.min(innerWidth-372,left))}}
    onCancel={close} onClick={e => { if (e.target === ref.current) close() }}>
    <div className="am-sheet">
      <div className="between"><strong>{title}</strong><Tool label="Закрыть" name="close" onClick={close}/></div>
      {settings ? <>
        {!!states.length && <div className="am-field">Состояние
          <StudioSelect label="Состояние" testId="view-state" value={draft.state}
            options={[{id:'',label:'Начало'}, ...states]} onChange={state => setDraft({...draft,state})} />
        </div>}
        <div className="am-field">Ширина
          <StudioSelect label="Ширина" testId="view-width" value={draft.width}
            options={sizes.map(id => ({id, label:id ? id + ' px' : 'Авто'}))}
            onChange={width => setDraft({...draft,width})} />
        </div>
        <label><input type="checkbox" checked={draft.sync} onChange={e => setDraft({...draft,sync:e.target.checked})}/>Прокрутка вместе</label>
      </> : <>
        <label className="am-search"><Glyph name="search"/><input type="search" aria-label="Поиск вариантов"
          placeholder="Поиск вариантов" value={query} onChange={e => search(e.target.value)}/></label>
        <div className="am-results">
          {visible.map(row)}
          {!!archived.length && <details open={archive || !!query} onToggle={e => { if (!query) showArchive(e.currentTarget.open) }}>
            <summary>Архив · {archived.length}</summary>{archived.map(row)}
          </details>}
          {!filtered.length && <p>Нет совпадений</p>}
        </div>
      </>}
      <div className="between">
        <button onClick={close}>Отмена</button>
        <button className="am-apply" disabled={!settings && !selected.length}
          onClick={() => apply(settings ? draft : {options:selected})}>
          {settings ? 'Применить' : selected.length ? 'Показать · ' + selected.length : 'Выберите вариант'}
        </button>
      </div>
    </div>
  </dialog>
}
