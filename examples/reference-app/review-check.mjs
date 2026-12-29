// Disposable browser context and synthetic project only. Never connect this to an owner profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const button = name => page.getByRole('button', { name, exact: true })
  const notes = () => page.locator('.notes').click()
  const status = text => page.locator('.decision').getByText(text, { exact: false }).waitFor()
  const frame = page.frameLocator('iframe')
  const url = server.resolvedUrls.local[0] + '#book'
  await page.goto(url)
  await frame.locator('#edit').waitFor()
  await notes()
  await button('Комментировать элемент').click()
  await frame.locator('#edit').click()
  await page.getByLabel('Комментарий', {exact:true}).fill('Clarify this action')
  await button('Добавить комментарий').click()
  await status('Нужны изменения')
  assert.equal(new URL(page.url()).hash, '#book')
  await button('Отметить исправленным').click()
  await status('Исправлено, на проверке')
  page.once('dialog', d => d.dismiss())
  await button('Утвердить версию').click()
  await status('Исправлено, на проверке')
  async function approveFixture() {
    page.once('dialog', d => d.accept())
    await button('Утвердить версию').click()
    await status('Утверждено')
  }
  await approveFixture()
  const downloaded = page.waitForEvent('download')
  await button('Скачать JSON').click()
  const file = JSON.parse(await readFile(await (await downloaded).path(), 'utf8'))
  assert.equal(file.version, 2)
  assert.equal(file.screens.book.comments[0].text, 'Clarify this action')
  assert.ok(file.screens.book.comments[0].target.endsWith('edit'))
  assert.equal(file.approvals, undefined)
  await page.reload()
  await frame.locator('#edit').waitFor()
  await notes()
  await status('Утверждено')
  file.approvals = { book: { approved: true } }
  file.screens.book.approved = true
  page.once('dialog', d => d.accept())
  await page.locator('input[type=file]').setInputFiles({
    name: 'review.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))
  })
  await status('Утверждение устарело')
  await page.getByText('Clarify this action', { exact: false }).first().waitFor()
  await approveFixture()
  await button('Удалить комментарий').click()
  await status('Утверждение устарело')
  await approveFixture()
  // Simulate restoring a decision from another build without changing feedback.
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith('review-studio.approvals.'))
    const marks = JSON.parse(localStorage.getItem(key))
    marks.book.revision = 'different-build'
    localStorage.setItem(key, JSON.stringify(marks))
  })
  await page.reload()
  await frame.locator('#edit').waitFor()
  await notes()
  await status('Утверждение устарело')
  const other = await page.context().newPage()
  other.setDefaultTimeout(5000)
  await other.goto(server.resolvedUrls.local[0] + '#edit')
  await other.frameLocator('iframe').locator('#page').waitFor()
  await other.locator('.notes').click()
  await page.locator('dialog textarea').fill('first tab')
  await other.locator('.decision').getByText('Статус недоступен', {exact:false}).waitFor()
  await other.locator('dialog textarea').fill('second tab')
  assert.equal(await other.getByText('Утвердить версию').count(), 0)
  const stored = await other.evaluate(() => JSON.parse(localStorage['reference-reader.feedback']))
  assert.equal(stored.book.note, 'first tab')
  assert.equal(stored.edit, undefined)
  await other.close()
  assert.deepEqual(errors, [])
  console.log('Element review, local decisions, portable feedback and invalidation passed')
} finally {
  await browser?.close()
  await server.close()
}
