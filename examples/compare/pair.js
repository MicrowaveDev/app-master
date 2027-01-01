import { mkdir, rmdir, unlink, open } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { compareScreens } from '../../compare.js'

async function decode(png) {
  if (!Buffer.isBuffer(png) || (await sharp(png).metadata()).format !== 'png')
    throw new Error('Expected PNG')
  const { data, info } = await sharp(png).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { width: info.width, height: info.height, data }
}

async function save(directory, reference, actual, diff) {
  directory = resolve(directory)
  const files = { 'reference.png': reference, 'actual.png': actual }
  if (diff) {
    const { data, ...size } = diff
    files['diff.png'] = await sharp(data, { raw: { ...size, channels: 4 } }).png().toBuffer()
  }
  await mkdir(directory)
  const owned = []
  try {
    for (const [name, bytes] of Object.entries(files)) {
      const file = join(directory, name)
      const handle = await open(file, 'wx')
      owned.push(file)
      try { await handle.writeFile(bytes) } finally { await handle.close() }
    }
  } catch (error) {
    await Promise.allSettled(owned.map(file => unlink(file)))
    await rmdir(directory)
    throw error
  }
}

export async function showPair(page, reference, actual, result) {
  const status = result.reason === 'size' ? 'Different image sizes' :
    result.ok ? 'Identical' : result.changed + ' changed pixels'
  await page.setContent(`<!doctype html><html lang="en"><title>Image comparison</title>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
    <style>
      body{margin:16px;background:#171b22;color:#eef3fa;font:16px system-ui}
      header,main{display:flex;justify-content:space-between;gap:16px}
      main{justify-content:center}figure{margin:0;width:min(50% - 8px, var(--width))}
      figcaption{margin:16px 0 8px}span{color:#bdcada}img{display:block;height:auto}
    </style>
    <header><strong>${status}</strong><span>Esc to close</span></header>
    <main>${[reference, actual].map((png, i) => {
      const size = (i ? result.actualSize : result.expectedSize) ?? result
      const width = Math.max(result.expectedSize?.width ?? result.width, result.actualSize?.width ?? result.width)
      const label = i ? 'B · Actual' : 'A · Reference'
      return `<figure style="--width:${width}px"><figcaption>${label} <span>${size.width} × ${size.height}</span></figcaption>
        <img alt="${label}" style="width:${100 * size.width / width}%" src="data:image/png;base64,${png.toString('base64')}"></figure>`
    }).join('')}</main></html>`)
  await page.exposeFunction('dismissPair', () => page.close())
  await page.evaluate(() => addEventListener('keydown', event => {
    if (event.key === 'Escape') window.dismissPair()
  }))
}

async function review(reference, actual, result) {
  const browser = await chromium.launch({ headless: false })
  try {
    const page = await browser.newPage({ viewport: null, offline: true })
    const closed = new Promise(resolve => page.once('close', resolve))
    await showPair(page, reference, actual, result)
    await closed
  } finally {
    await browser.close()
  }
}

export async function comparePair(reference, actual, { review: inspect, directory } = {}) {
  const frames = []
  for (const [side, png] of Object.entries({ reference, actual })) {
    const map = new Map()
    if (png != null) {
      try { map.set('pair', await decode(png)) }
      catch { return { ok: false, reason: 'invalid-' + side } }
    }
    frames.push(map)
  }
  const { results: [{ diff, id, ...result }] } = compareScreens(['pair'], ...frames)
  if (frames.every(map => map.size)) {
    if (inspect) await review(reference, actual, result)
    if (directory) await save(directory, reference, actual, diff)
  }
  return result
}
