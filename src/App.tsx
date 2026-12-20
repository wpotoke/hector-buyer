import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Building2, ChevronDown, ChevronRight, CircleHelp, ClipboardList, Files, FileText, Printer } from 'lucide-react'
import { labels, money, order, readStage, viewAt, type Stage, type OrderView } from './order.ts'
import { DemoMenu, CopyButton, InvoiceActions } from './components/Controls.tsx'
import { Overview, StageBadge } from './components/Summary.tsx'
import { Positions, PrintOrder } from './components/Positions.tsx'
import { Dialogs, type Popup } from './components/Dialogs.tsx'

function pageName() {
  if (location.hash === '#documents') return 'documents'
  if (location.hash === '#requests') return 'requests'
  return 'order'
}
type Page = ReturnType<typeof pageName>
const title = 'Заявка № ' + order.number

function Header({ page, open }: { page: Page; open: (p: Popup) => void }) {
  return <header className="top">
    <div className="wrap">
      <a className="brand" href="#order" aria-label="Гектор, к заявке"><img src="./mark.svg" width="32" height="32" alt=""/>Гектор</a>
      <nav aria-label="Кабинет покупателя">
        <a href="#requests" aria-current={page !== 'documents' ? 'page' : undefined}><ClipboardList/>Заявки</a>
        <a href="#documents" aria-current={page === 'documents' ? 'page' : undefined}><Files/>Документы</a>
      </nav>
      <button className="help-button square" title="Помощь по заявке" aria-label="Помощь по заявке" onClick={() => open('help')}>
        <CircleHelp size={21}/>
      </button>
      <button className="company" onClick={() => open('payer')} aria-label={'Реквизиты. ' + order.payer.name}>
        <span className="avatar" aria-hidden="true" data-initials="УП"/><span className="company-name">{order.payer.name}</span><ChevronDown size={16}/>
      </button>
    </div>
  </header>
}

function Documents({ view, preview }: { view: OrderView; preview: () => void }) {
  return <>
    <div className="title-row"><a href="#order" className="back" aria-label="К заявке"><ArrowLeft/></a><h1>Документы</h1></div>
    <div className="panel document">
      <div className="file-icon"><FileText size={30}/></div>
      <div>
        <h2>{view.total === null ? 'Счёт ещё не выставлен' : 'Счёт № ' + order.invoice.number}</h2>
        <p><a className="text-link" href="#order">{title}</a>
          {view.total !== null ? ' · ' + money(view.total) + ' · Не оплачен' : ' · Дождитесь предложения поставщика'}</p>
      </div>
      {view.total !== null && <InvoiceActions preview={preview}/>}
    </div>
  </>
}

function Requests({ view }: { view: OrderView }) {
  return <>
    <div className="title-row"><h1>Мои заявки</h1></div>
    <a className="panel request" href="#order">
      <div className="file-icon"><ClipboardList size={28}/></div>
      <div><h2>{title}</h2><p>{order.payer.name} · {view.items.length} позиций</p></div>
      <StageBadge view={view}/>
      <strong>{view.total === null ? 'Цена уточняется' : money(view.total)}</strong>
      <ChevronRight className="request-arrow" size={20}/>
    </a>
  </>
}

function OrderPage({ view, open, change }: {
  view: OrderView; open: (p: Popup) => void; change: (s: Stage) => void
}) {
  const [pendingVisit, setPendingVisit] = useState(0)
  const scrollOnVisit = useRef(false)
  useEffect(() => {
    if (!scrollOnVisit.current) return
    const el = document.getElementById('items')
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    scrollOnVisit.current = false
  }, [pendingVisit])
  function showPending() {
    scrollOnVisit.current = true
    setPendingVisit(n => n + 1)
  }

  return <>
    <div className="title-row order-heading">
      <div className="title">
        <a href="#requests" className="back" aria-label="Все заявки"><ArrowLeft size={22}/></a>
        <h1>{title}</h1>
        <CopyButton value={order.number} label="Скопировать номер заявки"/>
        <StageBadge view={view}/>
      </div>
      <div className="tools">
        <button className="square button plain print" title="Распечатать заявку" aria-label="Распечатать заявку" onClick={() => window.print()}><Printer size={18}/></button>
        <DemoMenu stage={view.stage} change={s => { setPendingVisit(0); change(s) }}/>
      </div>
      <button className="mobile-payer" onClick={() => open('payer')}>
        <Building2 size={15}/> Реквизиты
      </button>
    </div>
    <Overview view={view} showPending={showPending} review={() => open('review')} preview={() => open('preview')}/>
    <Positions key={view.stage + pendingVisit} view={view} show={open} initialFilter={pendingVisit ? 'pending' : 'all'}/>
    <button className="panel payer-line" onClick={() => open('payer')}>
      <Building2 size={20}/><span>Плательщик</span><strong>{order.payer.name}</strong>
      <span className="inline">Реквизиты <ChevronRight size={17}/></span>
    </button>
    <div className="printed">
      {order.payer.name} · ИНН {order.payer.inn} · КПП {order.payer.kpp}<br/>{order.payer.address} · {order.payer.email}
    </div>
    <PrintOrder view={view}/>
  </>
}

export default function App() {
  const [page, setPage] = useState<Page>(pageName)
  const [stage, setStage] = useState(() => readStage(location.search))
  const [popup, setPopup] = useState<Popup | null>(null)
  const view = viewAt(stage)

  useEffect(() => {
    function navigate() {
      setPopup(null)
      setPage(pageName())
      setStage(readStage(location.search))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('popstate', navigate)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('popstate', navigate)
    }
  }, [])

  useEffect(() => {
    document.title = (page === 'order' ? title : page === 'requests' ? 'Заявки' : 'Документы') + ' · Гектор'
  }, [page])

  function changeStage(next: Stage) {
    setPopup(null)
    const url = new URL(location.href)
    if (next === 'matching') url.searchParams.delete('stage')
    else url.searchParams.set('stage', next)
    history.replaceState(null, '', url)
    setStage(next)
  }

  return <>
    <a className="skip" href="#content" onClick={e => {
      e.preventDefault()
      document.getElementById('content')?.focus()
    }}>К содержанию</a>
    <Header page={page} open={setPopup}/>
    <main id="content" className="wrap" tabIndex={-1}>
      {page === 'order' && <OrderPage view={view} open={setPopup} change={changeStage}/>}
      {page === 'requests' && <Requests view={view}/>}
      {page === 'documents' && <Documents view={view} preview={() => setPopup('preview')}/>}
    </main>
    <footer className="wrap">
      <span>Гектор · Кабинет покупателя</span><span>Учебные данные. Счёт не предназначен для оплаты.</span>
    </footer>
    <span className="sr" role="status">{labels[stage].step}</span>
    {popup && <Dialogs popup={popup} setPopup={setPopup} view={view} change={changeStage}/>}
  </>
}
