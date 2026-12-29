// Optional DOM adapter for trusted preview frames. Use only on mock markup.
export function installTextReview(root, { classTarget = root, editClass = 'editing' } = {}) {
  const document = root.ownerDocument
  const frame = document.defaultView
  const host = frame.parent
  const previous = frame.setCopy
  const originals = new WeakMap()
  let changes = {}
  let editing = false

  function texts(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const result = []
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.data.trim() && !node.parentElement.closest('[hidden],svg,textarea,option,script,style,[contenteditable]'))
        result.push(node)
    }
    return result
  }

  function apply() {
    for (const node of texts(root)) {
      let entry = originals.get(node)
      if (!entry || entry.last !== node.data) {
        entry = { original: node.data }
        originals.set(node, entry)
      }
      const key = entry.original.trim()
      entry.last = Object.hasOwn(changes, key)
        ? entry.original.replace(key, () => changes[key]) : entry.original
      if (entry.last !== node.data) node.data = entry.last
    }
  }

  function setCopy(next, on) {
    editing = on
    changes = next
    classTarget.classList.toggle(editClass, on)
    apply()
  }
  const observer = new MutationObserver(apply)
  observer.observe(root, { subtree: true, childList: true, characterData: true })

  function pick(event) {
    if (!editing) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.type !== 'click') return
    const nodes = texts(event.target.closest('button') || event.target)
    const range = document.createRange()
    const hit = nodes.find(node => {
      range.selectNodeContents(node)
      return [...range.getClientRects()].some(rect =>
        rect.left <= event.clientX && event.clientX <= rect.right &&
        rect.top <= event.clientY && event.clientY <= rect.bottom)
    }) || nodes[0]
    if (hit) host.pick((originals.get(hit)?.original || hit.data).trim())
  }
  function keydown(event) {
    if (!editing) return
    if (event.key === 'Escape') host.exitEdit()
    if (event.key !== 'Tab') event.preventDefault()
  }
  const events = ['pointerdown', 'mousedown', 'click', 'submit']
  for (const name of events) document.addEventListener(name, pick, true)
  document.addEventListener('keydown', keydown, true)
  frame.setCopy = setCopy
  return () => {
    observer.disconnect()
    for (const name of events) document.removeEventListener(name, pick, true)
    document.removeEventListener('keydown', keydown, true)
    setCopy({}, false)
    if (frame.setCopy === setCopy) {
      if (previous) frame.setCopy = previous
      else delete frame.setCopy
    }
  }
}
