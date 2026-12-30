import { select } from './select.mjs'
import { variants } from './variants.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const errors = []
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
let browser
try {
  await server.listen()
  const baseURL = server.resolvedUrls.local[0]
  browser = await chromium.launch({ args: ['--disable-partial-raster', '--num-raster-threads=1'] })
  console.log('Chromium', browser.version())
  for (const width of [320, 390, 1024]) {
    const page = await browser.newPage({ baseURL, viewport: { width, height: 800 } })
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.route('**/*', route => route.request().url().startsWith(baseURL)
      ? route.continue() : route.abort())
    const snapshots = new Map()
    for (const entry of ['mock', 'app']) {
      const field = page.locator('#page')
      async function compare(name) {
        await page.mouse.move(0, 0)
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        const image = await page.screenshot({ animations: 'disabled', fullPage: true })
        if (entry === 'mock') snapshots.set(name, image)
        else assert(image.equals(snapshots.get(name)), 'UI mismatch at ' + width + ' ' + name)
      }
      await page.goto('/' + entry + '.html?network=error')
      await page.waitForSelector('[data-scene=book]')
      await compare('book')
      await page.click('#edit')
      await field.waitFor()
      await compare('edit')
      await field.fill('')
      await field.press('Enter')
      await page.waitForSelector('#hint[role=alert]')
      assert(await field.evaluate(e => e === document.activeElement))
      await field.fill('313')
      await page.click('#save')
      await page.waitForSelector('#hint[role=alert]')
      await field.fill('140')
      await page.click('#save')
      if (entry === 'mock') {
        await page.getByRole('button', { name: 'Повторить' }).waitFor()
        assert.equal(await field.inputValue(), '140')
        assert.match(await page.innerText('#position'), /86/)
        await page.click('#save')
      }
      await page.waitForSelector('[data-scene=saved]')
      assert.match(await page.innerText('#position'), /140/)
      await compare('saved')
      await page.reload()
      assert.match(await page.innerText('#position'), entry === 'mock' ? /86/ : /140/)
      await page.click('#reset')
      await page.goto('/' + entry + '.html?network=slow#edit')
      await field.fill('101')
      await page.getByText('Отмена').click()
      await page.click('#edit')
      assert.equal(await field.inputValue(), '86')
      await field.fill('110')
      await page.click('#save')
      if (entry === 'app') {
        await page.waitForSelector('[data-scene=saved]')
        await page.click('#reset')
        continue
      }
      await page.waitForSelector('#save:disabled')
      await page.click('#reset')
      await page.waitForTimeout(900) // let the cancelled 800 ms request expire
      await page.waitForSelector('[data-scene=book]')
      await page.reload()
      assert.match(await page.innerText('#position'), /86/)
    }
    await page.goto('/app.html#edit')
    await page.evaluate(() => {
      const write = Storage.prototype.setItem
      Storage.prototype.setItem = () => { Storage.prototype.setItem = write; throw new DOMException('Full', 'QuotaExceededError') }
    })
    await page.fill('#page', '105')
    await page.click('#save')
    assert.match(await page.getByRole('alert').innerText(), /хранилищу/)
    assert.equal(await page.inputValue('#page'), '105')
    await page.click('#save')
    await page.waitForSelector('[data-scene=saved]')
    await page.reload()
    assert.equal(await page.inputValue('#page'), '105')
    await page.click('#reset')
    console.log(width, 'mock/app match:', ...snapshots.keys())
    if (process.argv.includes('--studio')) {
      await page.goto('/#edit')
      const frame = page.frameLocator('iframe')
      await frame.locator('#page').fill('124')
      await frame.locator('#save').click()
      await page.waitForURL('**/#saved')
      await page.goto('/#book')
      await frame.locator('[data-scene=book]').waitFor()
      assert.match(await frame.locator('#position').innerText(), /86/)
      assert.equal(await page.locator('.filters').count(), 0)
      await page.goto('/?filters#saved')
      await frame.locator('[data-scene=saved]').waitFor()
      const filter = page.getByLabel('Фильтр макетов')
      await select(filter,'Чтение')
      await frame.locator('[data-scene=book]').waitFor()
      assert.equal(await page.locator('.index em').innerText(), '1 / 2')
      await page.getByTitle('Предыдущий экран').click()
      await frame.locator('[data-scene=edit]').waitFor()
      await page.locator('.index').click()
      await page.getByRole('searchbox').fill('saved')
      await page.getByText('Нет совпадений').waitFor()
      await page.getByLabel('Закрыть').click()
      await select(filter,'Закладка')
      await select(page.getByLabel('Вариант макета'),'Итог')
      await frame.locator('[data-scene=saved]').waitFor()
      assert(await page.locator('header').evaluate(el => el.scrollWidth <= el.clientWidth))
      await page.goto('/?filters#book')
      await frame.locator('[data-scene=book]').waitFor()
      assert.equal(await filter.getAttribute('data-value'), '')
      console.log(width, 'studio deep link, filters, save and jump passed')
      await variants(page, width)
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
