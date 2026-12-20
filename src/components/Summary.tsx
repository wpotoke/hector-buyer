import { ArrowRight, Check, Clock3, FileClock } from 'lucide-react'
import { labels, money, order, stages, type OrderView } from '../order.ts'
import { InvoiceActions } from './Controls.tsx'

interface OverviewProps {
  view: OrderView
  showPending: () => void
  review: () => void
  preview: () => void
}

export function StageBadge({ view }: { view: OrderView }) {
  return <span className={'badge ' + view.stage}>{labels[view.stage].badge}</span>
}

function Processing({ view, showPending, review }: Omit<OverviewProps, 'preview'>) {
  const { stage, count, items } = view
  const remaining = items.find(row => row.status === 'pending')
  if (stage === 'received') return <>
    <h2>Заявка получена</h2>
    <p>Проверим все {items.length} позиций и начнём подбор у поставщиков. От вас пока ничего не требуется.</p>
  </>
  if (stage === 'review') return <>
    <h2>Проверьте предложение</h2>
    <p>Можно согласовать {count} позиций сейчас или дождаться тройника.</p>
    <button className="inline" onClick={review}>Выбрать вариант <ArrowRight/></button>
  </>
  if (stage === 'approved') return <>
    <h2>Согласовано {count} позиций</h2>
    <p>Тройник остался на подборе. Сроки отгрузки остальных товаров считаются после оплаты. Учебный счёт оплачивать не нужно.</p>
  </>
  return <>
    <h2>Подобрано {count} из {items.length} позиций</h2>
    <p>Ищем <button className="text-link" onClick={showPending}>{remaining?.clientName.replace(/^Т/, 'т')}</button> у поставщиков.
      {' '}Пока от вас ничего не требуется.</p>
  </>
}

export function Overview({ view, showPending, review, preview }: OverviewProps) {
  const { stage, count, total } = view
  const step = stages.indexOf(stage)
  return <div className="overview">
    <section className="panel progress" aria-label="Обработка заявки">
      <div className="art" aria-hidden="true">
        <img src="./images/pallet.webp" width="800" height="708" alt="" fetchPriority="high"/>
      </div>
      <div className="explanation" aria-live="polite" aria-atomic="true" key={stage}>
        <Processing {...{view, showPending, review}} />
      </div>
      <ol className="timeline" aria-label="Этапы заявки">
        {stages.map((s, i) => {
          const done = i < step || stage === 'approved'
          return <li key={s} className={done ? 'done' : i === step ? 'now' : ''}
            aria-current={i === step ? 'step' : undefined}>
            <span className="marker">{done && <Check size={15} strokeWidth={3}/>}</span>
            <span className="sr">{done ? 'Завершено. ' : i === step ? 'Сейчас. ' : 'Далее. '}</span>
            <span>{labels[s].step}</span>
          </li>
        })}
      </ol>
    </section>
    <section className="panel billing" aria-label="Счёт и оплата">
      {total !== null ? <>
        <div className="bill-label">
          <span>Сумма по {count} позициям</span>
          <span className="payment"><Clock3 size={14}/>{view.payment === 'paid' ? 'Счёт оплачен' : 'Счёт не оплачен'}</span>
        </div>
        <strong className="total">{money(total)}</strong>
        <p>{stage === 'approved' ? 'Тройник в согласованный счёт не входит.' : 'Итог может измениться после подбора.'}</p>
        <InvoiceActions preview={preview} />
      </> : <div className="unissued">
        <FileClock size={30}/><h3>Счёт ещё не выставлен</h3>
        <p>Когда поставщики подтвердят цены, здесь появятся сумма и PDF для скачивания.</p>
      </div>}
      {total !== null && <span className="sr">Учебный счёт {order.invoice.number}. Не для реальных платежей.</span>}
    </section>
  </div>
}
