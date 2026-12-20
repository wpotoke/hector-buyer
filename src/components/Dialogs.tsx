import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Building2, Check, ChevronLeft, ChevronRight, ExternalLink, ZoomIn, ZoomOut, X } from 'lucide-react'
import { fileUrl, lineAmount, money, order, picture, type Item, type OrderView, type Stage } from '../order.ts'
import { CopyButton, DownloadLink } from './Controls.tsx'
import { ShippingTime } from './Positions.tsx'

export type Popup = 'payer' | 'help' | 'preview' | 'review' | Item

function Sheet({ title, close, children, wide = false }: {
  title: string; close: () => void; children: ReactNode; wide?: boolean
}) {
  const box = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog aria-labelledby="modal-heading" ref={box} className={wide ? 'wide-dialog' : ''}
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="dialog-inner">
      <div className="dialog-head">
        <h2 id="modal-heading">{title}</h2>
        <button className="square" onClick={close} aria-label="Закрыть"><X size={21}/></button>
      </div>
      {children}
    </div>
  </dialog>
}

function Payer() {
  const { payer } = order
  return <div className="dialog-content">
    <div className="payer"><Building2 size={26}/><strong>{payer.name}</strong></div>
    <dl>{[['ИНН', payer.inn], ['КПП', payer.kpp], ['Адрес', payer.address], ['Эл. почта', payer.email]].map(([name, value]) =>
      <div key={name}><dt>{name}</dt><dd>{value}<CopyButton value={value} label={'Скопировать поле «' + name + '»'}/></dd></div>)}
    </dl>
    <p className="notice">{payer.note}</p>
  </div>
}

function Preview() {
  const [zoom, setZoom] = useState(false)
  const [error, setError] = useState(false)
  return <>
    <div className="paper">
      {error ? <p>Превью недоступно. Откройте оригинал PDF в новой вкладке.</p> :
        <button onClick={() => setZoom(v => !v)} className={zoom ? 'zoomed' : ''}
          aria-label={zoom ? 'Уменьшить страницу' : 'Увеличить страницу'}>
          <img alt={'Счёт ' + order.invoice.number + ' на 9 позиций. ' + order.invoice.note}
            src="./materials/invoice-preview.webp" onError={() => setError(true)}/>
          <span>{zoom ? <ZoomOut/> : <ZoomIn/>}</span>
        </button>}
    </div>
    <div className="dialog-foot">
      <a className="inline" href={fileUrl} rel="noreferrer" target="_blank">Открыть PDF <ExternalLink size={16}/></a>
      <DownloadLink/>
    </div>
  </>
}

function Help() {
  return <div className="dialog-content help">
    <h3>Как сопоставить товары?</h3>
    <p>В каждой строке под предложением поставщика приведено название из вашей заявки. Нажмите на строку, чтобы проверить артикул и расчёт.</p>
    <h3>Что войдёт в счёт?</h3>
    <p>Только позиции с подтверждённой ценой. По товарам на подборе уточняем стоимость и сроки. Поиск и фильтры не меняют счёт.</p>
    <h3>Когда отгрузят товары?</h3>
    <p>Отсчёт рабочих дней начинается после оплаты. Точные сроки для каждой позиции указаны в её карточке.</p>
    <h3>Как посмотреть другие этапы?</h3>
    <p>На странице заявки выберите «Демо-сценарии». Это учебный кабинет. Согласование не отправляет заказ поставщику, платить не нужно.</p>
  </div>
}

function Details({ item }: { item: Item }) {
  const amount = lineAmount(item)
  return <div className="dialog-content details">
    <div className="product-stage">
      <img src={picture(item.id)} width={190} height={190} alt=""/>
      <small>Иллюстрация товара</small>
    </div>
    <h3>{item.supplierName || item.clientName}</h3>
    {item.supplierSku ? <p className="sku">Артикул {item.supplierSku}</p> : <p className="pending">Ожидает подбора</p>}
    {item.supplierName && <p className="source-name">В вашей заявке<br/><strong>{item.clientName}</strong></p>}
    <dl>
      <div><dt>Количество</dt><dd>{item.quantity} {item.unit}</dd></div>
      <div><dt>Цена за единицу</dt><dd>{item.unitPriceKopecks === null ? 'Уточняется' : money(item.unitPriceKopecks)}</dd></div>
      <div><dt>Отгрузка</dt><dd><ShippingTime eta={item.shippingEta}/></dd></div>
      <div><dt>Сумма</dt><dd>{amount === null ? 'Не входит в итог' : money(amount)}</dd></div>
    </dl>
    {amount === null && <p className="notice">После подбора здесь появятся товар поставщика, цена и срок отгрузки. Сумма заявки может измениться.</p>}
  </div>
}

export function Dialogs({ popup, setPopup, view, change }: {
  popup: Popup; setPopup: (p: Popup | null) => void; view: OrderView; change: (s: Stage) => void
}) {
  const close = () => setPopup(null)
  if (popup === 'payer') return <Sheet title="Реквизиты плательщика" close={close}><Payer/></Sheet>
  if (popup === 'help') return <Sheet title="Помощь по заявке" close={close}><Help/></Sheet>
  if (popup === 'preview') return <Sheet title={'Счёт № ' + order.invoice.number} close={close} wide><Preview/></Sheet>
  if (popup === 'review') return <Sheet title="Согласование предложения" close={close}>
    <div className="dialog-content decision">
      <h3>{view.count} позиций на {money(view.total!)}</h3>
      <p>Тройник DN160/110 45° (4 шт.) пока не подобран. Если согласовать предложение сейчас, тройник останется на подборе отдельно.</p>
      <p className="notice">Демонстрация. Реальный заказ не создаётся.</p>
      <button className="button primary" onClick={() => change('approved')}><Check size={18}/>Согласовать {view.count} позиций</button>
      <button className="button plain" onClick={() => change('matching')}>Дождаться подбора всех товаров</button>
    </div>
  </Sheet>

  const i = view.items.findIndex(p => p.id === popup.id)
  return <Sheet title={'Позиция ' + popup.id + ' из ' + view.items.length} close={close}>
    <Details item={popup}/>
    <div className="dialog-foot">
      <button className="button plain" disabled={!i} onClick={() => setPopup(view.items[i - 1])}>
        <ChevronLeft size={17}/> Назад
      </button>
      <button className="button plain" disabled={i === view.items.length - 1} onClick={() => setPopup(view.items[i + 1])}>
        Далее <ChevronRight size={17}/>
      </button>
    </div>
  </Sheet>
}
