import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { order, stages, readStage, viewAt, summarize, lineAmount, fileUrl, picture,
  money, findItems } from '../src/order.ts'

test('CSV и JSON описывают одинаковые позиции, цены и сроки', () => {
  const csv = readFileSync('src/data/positions.csv', 'utf8').trim().split(/\r?\n/)
  const fields = csv.shift().split(',')
  // Обратная сериализация исходной схемы, включая запятые в названии.
  const cell = v => /[",\r\n]/.test(String(v)) ? '"' + v.replaceAll('"', '""') + '"' : (v ?? '')
  assert.deepEqual(order.items.map(i => fields.map(f => cell(i[f])).join(',')), csv)
})

test('10 строк, 9 предложений, сумма пересчитана из копеек', () => {
  const view = viewAt('matching')
  assert.equal(view.items.length, 10)
  assert.equal(view.count, 9)
  assert.equal(view.count, order.processedCount)
  assert.equal(view.pending, 1)
  assert.equal(view.total, 13178600)
  assert.equal(view.total, order.totalKopecks)
  assert.equal(view.payment, 'unpaid')
  for (const i of view.items) assert.equal(lineAmount(i), i.lineTotalKopecks)
  assert.match(money(view.total), /^131\s786\s₽$/)
})

test('нет цены и нулевая цена имеют разный смысл', () => {
  const pending = order.items.at(-1)
  assert.equal(pending.id, 10)
  assert.equal(pending.quantity, 4)
  assert.equal(pending.supplierSku, null)
  assert.equal(pending.shippingEta, null)
  assert.equal(summarize([pending]).total, null)
  assert.equal(summarize([]).total, null)
  assert.equal(summarize([{ ...order.items[0], unitPriceKopecks: 0 }]).total, 0)
})

test('в первом состоянии скрыты все предложения и счёт', () => {
  const first = viewAt('received')
  assert.equal(first.payment, 'notIssued')
  assert.equal(first.total, null)
  assert.equal(first.pending, 10)
  for (const i of first.items) {
    for (const k of ['supplierName', 'supplierSku', 'lineTotalKopecks', 'shippingEta', 'unitPriceKopecks'])
      assert.equal(i[k], null)
  }
  assert.equal(viewAt('matching').count, 9)
})

test('согласование не меняет счёт и не имитирует оплату', () => {
  for (const stage of ['matching', 'review', 'approved']) {
    assert.equal(viewAt(stage).payment, 'unpaid')
    assert.equal(viewAt(stage).total, order.totalKopecks)
  }
  for (const stage of stages) assert.equal(readStage('?stage=' + stage), stage)
  assert.equal(readStage('?stage=unknown'), 'matching')
  assert.equal(readStage(''), 'matching')
})

test('поиск по обоим названиям и SKU, фильтры и сортировка не меняют исходный итог', () => {
  const lookup = (query, filter = 'all', sort = null) =>
    findItems(order.items, filter, query, sort).map(i => i.id)
  assert.deepEqual(lookup('сиНИкон'), [])
  assert.deepEqual(lookup('sinIKON 3.2'), [1])
  assert.deepEqual(lookup('нпвх'), [1, 2])
  assert.deepEqual(lookup('DEMO 009'), [9])
  assert.deepEqual(lookup('тройник', 'pending'), [10])
  assert.deepEqual(lookup('160/110', 'matched'), [])
  for (const desc of [true, false]) {
    const ids = lookup('', 'all', { key: 'lineTotalKopecks', desc })
    assert.equal(ids.at(-1), 10)
    assert.equal(ids[0], desc ? 8 : 7)
  }
  assert.equal(order.items[0].id, 1)
  assert.equal(summarize(order.items).total, 13178600)
})

test('для каждого товара есть изображение, PDF совпадает с исходным файлом', async () => {
  for (const i of order.items) assert.ok(existsSync('public/' + picture(i.id)))
  const data = readFileSync('public/' + fileUrl)
  assert.equal(data.subarray(0, 5).toString(), '%PDF-')
  const { createHash } = await import('node:crypto')
  assert.equal(createHash('sha256').update(data).digest('hex'), '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd')
})
