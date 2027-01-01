import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { comparePair } from './pair.js'

const help = `Compare two trusted synthetic pages (HTTP loopback only).
  node cli.js REFERENCE_URL ACTUAL_URL cases.json
  node cli.js --demo match
  node cli.js --demo regression
Append --pair ID@WIDTHxHEIGHT [--review | --export NEW_DIRECTORY]
Cases: non-empty array of {id, ready, click?, fixture?} with CSS selectors.
Exit 0 = identical, 1 = difference or capture failure, 2 = setup error.`
const viewports = [{ width: 390, height: 844 }, { width: 1280, height: 800 }]

function local(value) {
  const url = new URL(value)
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || url.username || url.password)
    throw new Error('Use an HTTP loopback URL without credentials')
  return url
}

async function options(args) {
  let [reference, actual, file] = args
  let demo
  if (reference === '--demo') {
    if (args.length !== 2 || !['match', 'regression'].includes(actual))
      throw new Error('Unknown demo. Choose match or regression.')
    demo = await readFile(new URL('./demo.html', import.meta.url), 'utf8')
    reference = 'http://127.0.0.1/reference'
    actual = 'http://127.0.0.1/' + actual
    file = new URL('./cases.json', import.meta.url)
  } else if (args.length !== 3 || file === '') throw new Error(help)

  reference = local(reference).href
  actual = local(actual).href
  if (reference === actual) throw new Error('Supply two distinct URLs')
  const cases = JSON.parse(await readFile(file, 'utf8'))
  if (!Array.isArray(cases) || !cases.length) throw new Error('Expected a non-empty case list')
  const ids = new Set()
  const valid = value => typeof value === 'string' && value.trim()
  for (const item of cases) {
    if (!valid(item?.id) || ids.has(item.id) || !valid(item.ready) ||
        ('click' in item && !valid(item.click)) ||
        Object.keys(item).some(key => !['id', 'ready', 'click', 'fixture'].includes(key)))
      throw new Error('Invalid or duplicate case. Expected {id, ready, click?, fixture?}')
    ids.add(item.id)
  }
  return { reference, actual, cases, demo }
}

async function capture(browser, url, viewport, state, demo) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce',
    locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block'
  })
  try {
    const errors = []
    const origin = local(url).origin
    // Intercept without connecting to a server (including Vite HMR).
    await context.routeWebSocket('**/*', () => {})
    await context.route('**/*', async route => {
      try {
        const request = route.request()
        if (local(request.url()).origin !== origin || request.method() !== 'GET')
          throw new Error('Blocked cross-origin or non-GET request')
        if (demo) return await route.fulfill({ contentType: 'text/html', body: demo })
        // Never allow Chromium to follow a redirect outside the route handler.
        const response = await route.fetch({ maxRedirects: 0, timeout: 10000 })
        if (!response.ok()) throw new Error(`HTTP ${response.status()} for ${request.url()}`)
        await route.fulfill({ response })
      } catch (error) {
        errors.push(error.message)
        await route.abort().catch(() => {})
      }
    })
    if ('fixture' in state)
      await context.addInitScript(value => { window.compareFixture = value }, state.fixture)
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', error => errors.push(error.message))
    const response = await page.goto(url).catch(error => { throw new Error(errors[0] ?? error.message) })
    if (!response?.ok() || !response.headers()['content-type']?.startsWith('text/html'))
      throw new Error('Expected an HTML page')
    if (state.click) await page.locator(state.click).click()
    await page.locator(state.ready).waitFor({ state: 'visible' })
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' })
    await page.mouse.move(viewport.width - 1, viewport.height - 1)
    await page.evaluate(async () => {
      await document.fonts.ready
      if (!document.body.innerText.trim() && !document.body.querySelector('img,svg,canvas,iframe'))
        throw new Error('Empty page. Check the URL and ready selector.')
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    const png = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' })
    if (errors.length) throw new Error(errors[0])
    if (page.url() !== url && !state.click) throw new Error('Unexpected navigation')
    return png
  } finally {
    await context.close()
  }
}

async function run(args) {
  if (args.length === 1 && args[0] === '--help') return console.log(help)
  const flags = args.splice(args[0] === '--demo' ? 2 : 3)
  const { reference, actual, cases, demo } = await options(args)
  const pairs = cases.flatMap(state => viewports.map(viewport => ({
    state, viewport, id: `${state.id}@${viewport.width}x${viewport.height}`
  })))
  const [flag, selector, action, directory] = flags
  if (flags.length && (flag !== '--pair' || !pairs.some(pair => pair.id === selector) ||
      !(flags.length === 2 || (action === '--review' && flags.length === 3) ||
        (action === '--export' && directory && !directory.startsWith('-') && flags.length === 4))))
    throw new Error(help)

  const browser = await chromium.launch()
  const report = { chromium: browser.version(), results: [] }
  try {
    for (const { state, viewport, id } of pairs) {
      if (selector && id !== selector) continue
      const images = {}
      const errors = {}
      for (const [side, url] of Object.entries({ reference, actual })) {
        try { images[side] = await capture(browser, url, viewport, state, demo) }
        catch { errors[side] = 'capture-failed' }
      }
      const result = await comparePair(images.reference, images.actual, { review: action === '--review', directory })
      report.results.push({ id, viewport, ...result, errors })
    }
    report.ok = report.results.every(result => result.ok)
    console.log(JSON.stringify(report))
    if (!report.ok) process.exitCode = 1
  } finally {
    await browser.close()
  }
}

run(process.argv.slice(2)).catch(error => {
  console.log(JSON.stringify({ ok: false, reason: error.code === 'EEXIST' ? 'destination-exists' : 'setup' }))
  process.exitCode = 2
})
