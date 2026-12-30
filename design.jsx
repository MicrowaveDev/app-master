import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { applicable, applyDesign, live, phases, sizes } from './design.js'

export function DesignBar({ config, screen, values, change, compare }) {
  const groups = applicable(config.groups, screen).filter(g => live(g).length > 1)
  if (!groups.length) return null
  return <div className="am-tools">
    {groups.map(g => <div key={g.id}>
      <label>{g.label}
        <select data-testid={'design-' + g.id} value={values[g.id] ?? g.baseline}
          onChange={e => change({ ...values, [g.id]: e.target.value })}>
          {live(g).map(o => <option key={o.id} value={o.id}>{o.label} · {phases.get(o.status)}</option>)}
        </select>
      </label>
      <button aria-label={'Сравнить · ' + g.label} onClick={() => compare({
        group: g.id, options: [...new Set([g.baseline, values[g.id] || g.baseline, ...live(g).map(o => o.id)])].slice(0, 2),
        state: '', width: 0, sync: false,
      })}>Сравнить</button>
    </div>)}
  </div>
}

// Each preview owns an immediate parent bridge. No sibling can register with
// the main shell through parent, including during startup or navigation.
function Sample({ src, srcDoc, screen, config, values, option, state, windows, full, fullscreen, review }) {
  const outer = useRef()
  const [scene, setScene] = useState('')
  const [failed, fail] = useState(false)
  useLayoutEffect(() => {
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
      networkChanged() {}, exitEdit() {}, pick() {},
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
    {!full && <div className="am-caption">
      <em>{option.label}</em>
      <button disabled={failed || scene !== screen} onClick={review}>Правки и выбор</button>
      <button aria-label={'На весь экран · ' + option.label} onClick={fullscreen}>⛶</button>
    </div>}
    {failed ? <p role="alert">Состояние недоступно. Смените его или начните заново.</p>
      : away && <small>Другой экран. Для правок вернитесь или нажмите «Заново».</small>}
    <iframe ref={outer} title={option.label} inert={failed} style={{ display: failed ? 'none' : undefined }}
      data-testid={'sample-' + option.id} />
  </>
}

export function Comparison({ config, screen, values, spec, update, close, review, src, srcDoc }) {
  const group = config.groups.find(g => g.id === spec.group)
  const options = live(group)
  const states = applicable(config.states, screen)
  const [full, fullscreen] = useState('')
  const [rejected, reject] = useState(false)
  const [focus, setFocus] = useState('')
  const [reset, restart] = useState(0)
  const [available, resize] = useState(innerWidth)
  const windows = useRef(new Map())
  const back = useRef()
  const patch = fields => update({ ...spec, ...fields })
  const width = spec.width || Math.min(390, available)
  const single = available < width * spec.options.length + 8 * (spec.options.length - 1)
  const shown = full || focus || (single ? spec.options[0] : '')
  useLayoutEffect(() => {
    back.current.focus()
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
  return <div data-full={!!full} className="am-comparison" role="region" aria-label="Сравнение">
    <div className="am-tools">
      <button ref={back} onClick={close}>← К макету</button>
      <strong>{group.label}</strong>
      {states.length > 0 && <select aria-label="Состояние" value={spec.state}
        onChange={e => patch({ state: e.target.value })}>
        <option value="">Начало</option>
        {states.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>}
      <select aria-label="Ширина" value={spec.width} onChange={e => patch({ width: Number(e.target.value) })}>
        {sizes.map(n => <option key={n} value={n}>{n ? n + ' px' : 'Авто'}</option>)}
      </select>
      <label><input type="checkbox" checked={spec.sync} onChange={e => patch({ sync: e.target.checked })} />Прокрутка вместе</label>
      <button onClick={() => restart(reset + 1)}>Заново</button>
      <button onClick={async () => {
        try { await navigator.clipboard.writeText(location.href) }
        catch { prompt('Ссылка на сравнение', location.href) }
      }}>Копировать ссылку</button>
    </div>
    <div className="am-tools">
      {options.map(o => {
        const on = spec.options.includes(o.id)
        return <div key={o.id}>
          {options.length > 2 && <input type="checkbox" aria-label={'В сравнении · ' + o.label}
            checked={on} disabled={on && spec.options.length === 2}
            onChange={() => {
              if (focus === o.id) setFocus('')
              patch({ options: on ? spec.options.filter(id => id !== o.id) : [...spec.options, o.id] })
            }} />}
          <button disabled={!on} aria-pressed={shown === o.id} onClick={() => setFocus(o.id)}>{o.label}</button>
        </div>
      })}
      {!single && <button aria-pressed={!focus} onClick={() => setFocus('')}>Рядом</button>}
    </div>
    {full && <button onClick={() => fullscreen('')}>← К сравнению</button>}
    {rejected && <div role="alert">Макет отклонил вариант. Выберите другой.</div>}
    <div className="am-samples">
      {spec.options.map(id => {
        const option = options.find(o => o.id === id)
        return <section key={id} data-testid={'panel-' + id} style={{ width }} data-hidden={!!shown && shown !== id}>
          <Sample key={JSON.stringify([spec.state, reset])}
            {...{ src, srcDoc, screen, config, option, windows, full }} state={spec.state}
            review={() => reject(!review(id))} fullscreen={() => fullscreen(id)}
            values={{ ...values, [group.id]: id }} />
        </section>
      })}
    </div>
  </div>
}
