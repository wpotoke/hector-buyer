import data from './data/order.json' with { type: 'json' }

export const order = data
export type Item = typeof data.items[number]
export const stages = ['received', 'matching', 'review', 'approved'] as const
export type Stage = typeof stages[number]
export type OrderView = ReturnType<typeof viewAt>
export type Filter = 'all' | 'matched' | 'pending'
export type SortKey = 'quantity' | 'unitPriceKopecks' | 'lineTotalKopecks' | 'shippingEta'
export type Sort = { key: SortKey; desc: boolean } | null

export const labels = {
  received: { step: 'Заявка принята', badge: 'Принята', hint: 'Товары ещё не подобраны' },
  matching: { step: 'Подбор товаров', badge: 'В работе', hint: 'Идёт подбор последней позиции' },
  review: { step: 'Ваше решение', badge: 'На согласовании', hint: 'Согласовать часть или дождаться всех товаров' },
  approved: { step: 'Согласована', badge: 'Согласована', hint: 'Состав подтверждён, счёт не оплачен' },
} satisfies Record<Stage, { step: string; badge: string; hint: string }>

export function readStage(query: string): Stage {
  const value = new URLSearchParams(query).get('stage')
  return stages.find(s => s === value) ?? 'matching'
}

// Ранний снимок не должен раскрывать будущие цены, артикулы и сроки.
function requested(item: Item): Item {
  return {
    ...item, status: 'pending', supplierName: null, supplierSku: null,
    shippingEta: null, unitPriceKopecks: null, lineTotalKopecks: null,
  }
}

export function lineAmount(item: Item): number | null {
  return item.unitPriceKopecks === null ? null : item.quantity * item.unitPriceKopecks
}

export function summarize(items: Item[]) {
  const priced = items.filter(item => lineAmount(item) !== null)
  return {
    count: priced.length,
    pending: items.length - priced.length,
    total: priced.length ? priced.reduce((sum, item) => sum + lineAmount(item)!, 0) : null,
  }
}

export function viewAt(stage: Stage) {
  const items = stage === 'received' ? order.items.map(requested) : order.items
  const bill = summarize(items)
  const payment = bill.total === null ? 'notIssued'
    : order.paymentStatus === 'paid' ? 'paid' : 'unpaid'
  return { stage, items, ...bill, payment } as const
}

const rubles = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0 })
export function money(kopecks: number): string {
  return rubles.format(kopecks / 100) + '\u00a0₽'
}

export function shipping(eta: string) {
  return eta.replace(/(\d+)-(\d+)/, '$1–$2').replace(' после оплаты', '')
}

export const fileUrl = './materials/' + order.invoice.filename
export const downloadName = 'Счёт-' + order.invoice.number + '.pdf'

const productImages = new Map([
  [1, 'pipe-3'], [2, 'pipe-2'], [3, 'elbow-45'], [4, 'elbow-87'], [5, 'tee'],
  [6, 'coupling'], [7, 'cap'], [8, 'pipe-160'], [9, 'valve'], [10, 'tee-160'],
])
export function picture(id: number) {
  return './images/' + productImages.get(id) + '.webp'
}

const normalized = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
  .replace(/[х×]/g, 'x').replace(/[,]/g, '.').replace(/[\s\-‐–°]+/g, '')
export function findItems(items: Item[], filter: Filter, query: string, sort: Sort) {
  const words = query.trim().split(/\s+/).map(normalized)
  const result = items.filter(item => {
    if (filter !== 'all' && item.status !== filter) return false
    const text = normalized([item.clientName, item.supplierName, item.supplierSku].join('|'))
    return words.every(w => text.includes(w))
  })
  if (!sort) return result
  const { key, desc } = sort
  // Неизвестные значения остаются в конце при любом направлении сортировки.
  return result.sort((a, b) => {
    const x = a[key]
    const y = b[key]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    const delta = Number.parseFloat(String(x)) - Number.parseFloat(String(y))
    return desc ? -delta : delta
  })
}
