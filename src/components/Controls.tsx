import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Download, Eye, SlidersHorizontal } from 'lucide-react'
import { downloadName, fileUrl, labels, stages, type Stage } from '../order.ts'

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const id = setTimeout(() => setStatus(''), 1900)
    return () => clearTimeout(id)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('Скопировано')
    } catch {
      setStatus('Выделите текст вручную')
    }
  }

  return <button className="copy" aria-label={label} title={label} onClick={copy}>
    {status === 'Скопировано' ? <Check /> : <Copy />}
    <span role="status">{status}</span>
  </button>
}

export function DemoMenu({ stage, change }: { stage: Stage; change: (s: Stage) => void }) {
  const [open, setOpen] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(e: PointerEvent | FocusEvent) {
      if (!el.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') { setOpen(false); trigger.current?.focus() }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return <div className="demo" ref={el}>
    <button ref={trigger} className="button plain" aria-expanded={open} aria-controls="scenarios"
      onClick={() => setOpen(v => !v)} aria-label="Демо-сценарии">
      <SlidersHorizontal size={17} /> <span className="wide">Демо-сценарии</span><span className="small">Демо</span>
      <ChevronDown className="down" size={16} />
    </button>
    <div id="scenarios" className="options" hidden={!open}>
      <strong>Этапы заявки</strong>
      {stages.map(s => <button key={s} onClick={() => {
        change(s)
        setOpen(false)
        trigger.current?.focus()
      }} aria-pressed={s === stage}>
        <span>{labels[s].step}<small>{labels[s].hint}</small></span>
        {s === stage && <Check size={18}/>}
      </button>)}
      <p>Учебный режим. Изменения видны только вам.</p>
    </div>
  </div>
}

export function DownloadLink() {
  return <a className="button primary download" href={fileUrl} download={downloadName}>
    <Download size={19} /> Скачать счёт <span>PDF</span>
  </a>
}

export function InvoiceActions({ preview }: { preview: () => void }) {
  return <div className="actions">
    <DownloadLink />
    <button className="button plain square" onClick={preview} aria-label="Предпросмотр счёта"
      title="Предпросмотр счёта"><Eye size={21}/></button>
  </div>
}
