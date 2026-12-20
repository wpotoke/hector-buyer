import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Clock3, Search, SearchX, Truck, X } from 'lucide-react'
import { findItems, lineAmount, money, picture, shipping, summarize } from '../order.ts'
import type { Filter, Item, OrderView, Sort, SortKey } from '../order.ts'

export function ShippingTime({ eta }: { eta: string | null }) {
  return eta ? <span className="shipping">
    <Truck size={17} />
    <span>{shipping(eta)} <small>после оплаты</small></span>
  </span> : <span className="muted">Уточняется</span>
}

function Row({ item, show }: { item: Item; show: (i: Item) => void }) {
  const total = lineAmount(item)
  return <tr onClick={() => show(item)} className={total === null ? 'waiting' : ''}>
    <th scope="row">
      <div className="product">
        <img className="thumbnail" src={picture(item.id)} width="62" height="62" alt="" loading="lazy" />
        <div>
          <button className="item-link" aria-haspopup="dialog" aria-label={'Открыть позицию ' + item.id + '. ' + (item.supplierName || item.clientName)}>
            {item.supplierName || item.clientName}
          </button>
          {item.supplierName ? <div className="requested"><span>В заявке</span> {item.clientName}</div>
            : <span className="pending"><Clock3 size={14} /> Ожидает подбора</span>}
        </div>
      </div>
    </th>
    <td className="quantity">{item.quantity} {item.unit}</td>
    <td className="price">{item.unitPriceKopecks === null ? <span className="muted">Нет цены</span> :
      <><span className="small">× </span>{money(item.unitPriceKopecks)}</>}</td>
    <td className="line-total">{total === null ? <span className="muted">Вне итога</span> : money(total)}</td>
    <td className="eta"><span className="small">Отгрузка </span><ShippingTime eta={item.shippingEta}/></td>
    <td className="go" aria-hidden="true"><ChevronRight size={18}/></td>
  </tr>
}

const columns: [SortKey, string][] = [
  ['quantity', 'Кол-во'], ['unitPriceKopecks', 'Цена за ед.'], ['lineTotalKopecks', 'Сумма'], ['shippingEta', 'Отгрузка'],
]

export function Positions({ view, show, initialFilter }: {
  view: OrderView; show: (i: Item) => void; initialFilter: Filter
}) {
  const [filter, setFilter] = useState<Filter>(initialFilter)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>(null)
  const rows = findItems(view.items, filter, query, sort)
  const subset = summarize(rows)
  const filtered = filter !== 'all' || query.trim() !== ''
  const tabs: [Filter, string, number][] = [
    ['all', 'Все', view.items.length], ['matched', 'Подобраны', view.count], ['pending', 'На подборе', view.pending],
  ]

  function changeSort(key: SortKey) {
    setSort(prev => prev?.key !== key ? { key, desc: false } : prev.desc ? null : { key, desc: true })
  }

  return <section className="panel positions" id="items" aria-labelledby="positions-title" tabIndex={-1}>
    <div className="toolbar">
      <h2 id="positions-title">Состав заявки</h2>
      <div className="filters" role="group" aria-label="Статус позиции">
        {tabs.map(([value, name, count]) => <button key={value} onClick={() => setFilter(value)}
          aria-pressed={filter === value} disabled={!count}>
          {name} <span>{count}</span>
        </button>)}
      </div>
      <label className="search">
        <Search size={18}/>
        <input type="search" aria-label="Поиск по названию или артикулу" placeholder="Поиск по товарам"
          value={query} onChange={e => setQuery(e.target.value)}/>
        {query && <button aria-label="Очистить поиск" onClick={e => {
          setQuery('')
          e.currentTarget.parentElement?.querySelector('input')?.focus()
        }}><X size={16}/></button>}
      </label>
    </div>
    <span className="sr" role="status">Найдено позиций {rows.length}</span>
    <table className="item-table" aria-label="Предложения поставщика и исходные позиции">
      <thead><tr>
        <th scope="col">Товар поставщика <span>/ Ваша заявка</span></th>
        {columns.map(([key, title]) => {
          const active = sort?.key === key
          const Icon = active ? sort.desc ? ArrowDown : ArrowUp : ArrowUpDown
          return <th scope="col" key={key} aria-sort={!active ? 'none' : sort.desc ? 'descending' : 'ascending'}>
            <button onClick={() => changeSort(key)}>{title}<Icon size={14}/></button>
          </th>
        })}
        <th scope="col" aria-label="Подробности"/>
      </tr></thead>
      <tbody>{rows.map(item => <Row key={item.id} item={item} show={show}/>)}</tbody>
    </table>
    {!rows.length ? <div className="empty">
      <SearchX size={32} />
      <h3>Товаров не найдено</h3>
      <p>Проверьте название, артикул или выбранный статус.</p>
      <button className="button plain" onClick={() => {setQuery(''); setFilter('all')}}>Сбросить фильтры</button>
    </div> : <div className="table-foot">
      <span>{filtered ? 'Показано ' + rows.length + ' из ' + view.items.length : 'Всего позиций ' + view.items.length}</span>
      {subset.total !== null
        ? <span>{filtered ? 'Сумма по фильтру' : 'Итого за ' + subset.count + ' позиций'} <strong>{money(subset.total)}</strong></span>
        : <span>Стоимость уточняется</span>}
    </div>}
  </section>
}

export function PrintOrder({ view }: { view: OrderView }) {
  const { items, total } = view
  return <section className="printed">
    <h2>Состав заявки</h2>
    <table><thead><tr><th>Товар</th><th>Кол-во</th><th>Цена</th><th>Сумма</th><th>Отгрузка</th></tr></thead>
      <tbody>{items.map(i => <tr key={i.id}>
        <td><strong>{i.supplierName || 'Ожидает подбора'}</strong><br/>В заявке — {i.clientName}</td>
        <td>{i.quantity} {i.unit}</td>
        <td>{i.unitPriceKopecks === null ? '—' : money(i.unitPriceKopecks)}</td>
        <td>{i.lineTotalKopecks === null ? 'Вне итога' : money(i.lineTotalKopecks)}</td>
        <td>{i.shippingEta || 'Уточняется'}</td>
      </tr>)}</tbody>
    </table>
    <p>{total === null ? 'Цены уточняются' : 'Сумма по оценённым позициям — ' + money(total)}</p>
  </section>
}
