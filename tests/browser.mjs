// Проверяем собранный dist, включая запуск из подкаталога, как на GitHub Pages.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { preview } from 'vite'

const require = createRequire(import.meta.url)
const server = await preview({
  base: '/hector-buyer/',
  preview: { host: '127.0.0.1', port: 4191, open: false },
})
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch({ headless: true })
const invoice = await readFile('public/materials/invoice-demo.pdf')

async function check(width) {
  const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok() && r.status() >= 400) errors.push(r.url()) })
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const link = name => page.getByRole('link', { name })
  const row = page.locator('.item-table tbody tr')
  const download = link(/Скачать счёт/)
  const stage = async name => {
    await button('Демо-сценарии').click()
    await page.locator('#scenarios').getByRole('button', { name }).click()
  }
  async function noOverflow() {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Горизонтальный скролл')
  }
  async function checkPdf() {
    const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
    assert.match(file.suggestedFilename(), /DEMO-853933\.pdf$/)
    assert.deepEqual(await readFile(await file.path()), invoice)
  }
  async function a11y() {
    const problems = await page.evaluate(async () => {
      const result = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })
      return result.violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => [n.target, n.failureSummary])])
    })
    assert.deepEqual(problems, [], 'axe ' + width + ' ' + JSON.stringify(problems))
  }

  await page.goto(url)
  await page.getByRole('heading', { name: /Подобрано 9 из 10/ }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  await noOverflow()
  for (const w of width === 360 ? [320, 390, 600, 768, 926, 1061, 1280, width] : [width]) {
    await page.setViewportSize({ width: w, height: 850 })
    await noOverflow()
    const separated = await page.evaluate(() => {
      const area = selector => document.querySelector(selector).getBoundingClientRect()
      const picture = area('.art img')
      return ['.explanation', '.timeline'].every(selector => {
        const rect = area(selector)
        return picture.left >= rect.right || picture.bottom <= rect.top
      })
    })
    assert.ok(separated, 'Иллюстрация пересекается с содержимым при ширине ' + w)
  }
  assert.equal(await row.count(), 10)
  assert.match(await page.locator('.total').innerText(), /131\s786\s₽/)
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  await a11y()
  await checkPdf()
  await button('Предпросмотр счёта').click()
  const image = page.getByRole('dialog').locator('img')
  await image.evaluate(img => img.decode())
  await button('Увеличить страницу').click()
  await button('Уменьшить страницу').click()
  await page.keyboard.press('Escape')
  await button(/Реквизиты\. ООО/).click()
  assert.match(await page.getByRole('dialog').innerText(), /buyer@example.com/)
  await button('Закрыть').click()
  await button(/тройник DN160\/110/).first().click()
  assert.equal(await row.count(), 1)
  assert.match(await row.innerText(), /Ожидает подбора/)
  assert.doesNotMatch(await row.innerText(), /₽/)
  await button(/Открыть позицию 10\./).click()
  await button('Назад').click()
  assert.match(await page.getByRole('dialog').innerText(), /DEMO-009/)
  await button('Далее').click()
  await button('Закрыть').click()
  await button(/^Все 10/).click()
  const search = page.getByRole('searchbox')
  await search.fill('DEMO-002')
  assert.equal(await row.count(), 1)
  await search.fill('неизвестный товар')
  await button('Сбросить фильтры').click()
  assert.equal(await row.count(), 10)
  if (width > 760) {
    await button('Сумма').click()
    assert.match(await row.first().innerText(), /Заглушка/)
    await button('Сумма').click()
    assert.match(await row.first().innerText(), /48\s700/)
    assert.match(await row.last().innerText(), /Вне итога/)
  }
  await stage(/^Заявка принята/)
  assert.equal(await download.count(), 0)
  assert.equal(await page.locator('.item-table .pending').count(), 10)
  await noOverflow()
  await stage(/^Ваше решение/)
  await button('Выбрать вариант').click()
  await button('Дождаться подбора всех товаров').click()
  await page.getByRole('heading', { name: /Подобрано 9 из 10/ }).waitFor()
  await stage(/^Ваше решение/)
  await button('Выбрать вариант').click()
  await button('Согласовать 9 позиций').click()
  await page.getByRole('heading', { name: 'Согласовано 9 позиций' }).waitFor()
  await noOverflow()
  assert.match(await page.locator('.payment').innerText(), /Счёт не оплачен/)
  await page.reload()
  await page.getByRole('heading', { name: 'Согласовано 9 позиций' }).waitFor()
  await link('Документы').click()
  await page.getByRole('heading', { name: /DEMO-853933/ }).waitFor()
  await checkPdf()
  await link('Заявки').click()
  await link(/Заявка № 853933/).click()
  await stage(/^Подбор товаров/)
  assert.equal(await row.count(), 10)
  assert.deepEqual(errors, [])
  await page.close()
  console.log('✓ ' + width + ' px — статусы, согласование, поиск, PDF, навигация, axe')
}

try {
  for (const width of [1440, 360]) await check(width)
} finally {
  await browser.close()
  await server.close()
}
