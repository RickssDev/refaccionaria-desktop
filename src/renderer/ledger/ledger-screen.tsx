import { useCallback, useEffect, useRef, useState } from 'react'
import { categoryName, leftCents, PERIODS, rangeProblems, type EntryKind, type Period } from '@shared/domain/ledger-rules'
import { formatCents, formatSigned } from '@shared/domain/money'
import { dateOf } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { Ledger, LedgerEntry, LedgerGetInput } from '@shared/schemas/ledger'
import { call, failureText } from '../app/ipc'
import type { LeaveGuard } from '../catalog/product-form'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion, StatusRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'
import { Bill } from './bill'
import { EntryForm } from './entry-form'
import { EntryRow } from './entry-row'
import { KIND_NAMES, longDate, rangeText } from './ledger-text'
import { RemoveDialog } from './remove-dialog'

const PERIOD_NAMES: Record<Period, string> = { hoy: 'Hoy', semana: 'Esta semana', mes: 'Este mes' }
const PERIOD_TITLES: Record<Period, string> = { hoy: 'Cuentas de hoy', semana: 'Cuentas de esta semana', mes: 'Cuentas de este mes' }
const entryId = (id: string) => `apunte-${id}`
const newEntry = (kind: EntryKind) => `anotar-${kind}`

/** Cuentas (010): el periodo, sus gastos e ingresos y lo que quedó. Solo administradores. */
export function LedgerScreen({ api, guard }: { api: Api; guard: LeaveGuard }) {
  const [view, setView] = useState<LedgerGetInput>({ period: 'mes' })
  /** Fechas como se escriben; `null` mientras se ve un periodo hecho. */
  const [dates, setDates] = useState<{ from: string; to: string } | null>(null)
  /** Lo que se ve, con el periodo que lo dio: el título habla de lo que se ve. */
  const [shown, setShown] = useState<{ view: LedgerGetInput; ledger: Ledger; today: string } | null>(null)
  const [alert, setAlert] = useState('')
  const [saved, setSaved] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  /** Mientras se anota o corrige, esta pantalla conserva su periodo para volver a lo mismo. */
  const [capture, setCapture] = useState<{ kind: EntryKind; entry?: LedgerEntry } | null>(null)
  const [removing, setRemoving] = useState<LedgerEntry | null>(null)
  const { run } = useSingleRun()
  const title = useRef<HTMLHeadingElement>(null)
  /** Una respuesta de otro periodo es vieja y se descarta. */
  const turn = useRef(0)
  /** Lo que recibe el foco en cuanto se dibuje. */
  const focusOn = useRef<string | null>('cuentas-titulo')

  const load = useCallback(
    async (asked: LedgerGetInput) => {
      const mine = ++turn.current
      const result = await call(api.getLedger(asked))
      if (mine !== turn.current) return
      if (!result?.ok) return setAlert(failureText(result))
      if (result.data.status !== 'ok') return
      setAlert('')
      setShown({ view: asked, ledger: result.data, today: dateOf(Date.now()) })
    },
    [api]
  )
  useEffect(() => {
    void Promise.resolve().then(() => load(view))
  }, [load, view])
  useEffect(() => {
    const id = focusOn.current
    if (id === null || capture || removing || (!shown && !alert)) return
    focusOn.current = null
    ;(document.getElementById(id) ?? title.current)?.focus()
  }, [shown, capture, removing, alert])

  const go = (next: LedgerGetInput) => {
    setSelected(null)
    setSaved('')
    setView(next)
  }
  const problems = dates ? rangeProblems(dates.from, dates.to) : {}
  const editDates = (part: { from?: string; to?: string }) => {
    const next = { ...dates!, ...part }
    setDates(next)
    const { from, to } = rangeProblems(next.from, next.to)
    if (!from && !to) go(next)
  }
  const more = () =>
    run(async () => {
      const { view: asked, ledger, today } = shown!
      const mine = ++turn.current
      const result = await call(api.listLedger({ from: ledger.from, to: ledger.to, before: ledger.next! }))
      if (mine !== turn.current) return
      if (!result?.ok) return setAlert(failureText(result))
      focusOn.current = result.data.entries[0] ? entryId(result.data.entries[0].entryId) : null
      setAlert('')
      setShown({ view: asked, today, ledger: { ...ledger, entries: [...ledger.entries, ...result.data.entries], next: result.data.next } })
    })

  if (capture)
    return (
      <EntryForm
        api={api}
        kind={capture.kind}
        entry={capture.entry}
        guard={guard}
        onBack={() =>
          void run(async () => {
            // Puede haber cambiado: se vuelve a leer antes de mostrarla.
            if (capture.entry) await load(view)
            focusOn.current = capture.entry ? entryId(capture.entry.entryId) : newEntry(capture.kind)
            setCapture(null)
          })
        }
        onSaved={(id, date) =>
          void run(async () => {
            await load(view)
            const { ledger, today } = shown!
            const what = `${KIND_NAMES[capture.kind].title} guardado`
            setSaved(date >= ledger.from && date <= ledger.to ? `${what}.` : `${what} con fecha del ${longDate(date, today)}, fuera de las fechas que ves.`)
            setSelected(entryId(id))
            focusOn.current = entryId(id)
            setCapture(null)
          })
        }
      />
    )

  // Se dibuja ya con sus datos: en una ventana chica la cuenta va arriba y empujaría lo demás.
  if (!shown && !alert) return <div aria-busy="true" />
  const ledger = shown?.ledger
  const today = shown?.today ?? ''
  const range = ledger ? rangeText(ledger.from, ledger.to, today) : ''
  const heading = !shown ? 'Cuentas de este mes' : 'period' in shown.view ? PERIOD_TITLES[shown.view.period] : `Cuentas del ${range}`
  const left = ledger ? leftCents(ledger.totals) : 0
  const start = (kind: EntryKind, entry?: LedgerEntry) => {
    setSaved('')
    setCapture({ kind, entry })
  }
  return (
    <div className="counter">
      <section className="pay acc" aria-labelledby="cuentas-titulo">
        <h1 id="cuentas-titulo" ref={title} tabIndex={-1}>
          {heading}
        </h1>
        <p role="status" className="sr-only">
          {ledger && `${heading}: ${left < 0 ? 'se perdió' : 'quedó'} ${formatSigned(left)}`}
        </p>
        <AlertRegion>{alert || undefined}</AlertRegion>
        <StatusRegion tone="success">{saved || undefined}</StatusRegion>
        <div className="acc__top">
          <fieldset className="kinds">
            <legend>De cuándo</legend>
            {PERIODS.map((period) => (
              <label key={period}>
                <input
                  type="radio"
                  name="periodo"
                  checked={!dates && 'period' in view && view.period === period}
                  onChange={() => {
                    setDates(null)
                    go({ period })
                  }}
                />
                {PERIOD_NAMES[period]}
              </label>
            ))}
            <label>
              <input type="radio" name="periodo" checked={dates !== null} disabled={!ledger} onChange={() => editDates({ from: ledger!.from, to: ledger!.to })} />
              Otras fechas
            </label>
          </fieldset>
          {dates && (
            <div className="acc__dates">
              <Field label="Desde" type="date" value={dates.from} onChange={(from) => editDates({ from })} error={problems.from} />
              <Field label="Hasta" type="date" value={dates.to} onChange={(to) => editDates({ to })} error={problems.to} />
            </div>
          )}
        </div>
        {ledger && (
          <>
            <div className="acc__head">
              <h2>
                Gastos: <span className="mono">{formatCents(ledger.totals.expensesCents)}</span>
              </h2>
              <div className="acc__do">
                <Button id={newEntry('ingreso')} variant="secondary" onClick={() => start('ingreso')}>
                  Anotar ingreso
                </Button>
                <Button id={newEntry('gasto')} onClick={() => start('gasto')}>
                  Anotar gasto
                </Button>
              </div>
            </div>
            {ledger.categories.length > 0 ? (
              <dl className="types">
                {ledger.categories.map(({ category, cents }) => (
                  <div key={category}>
                    <dt>{categoryName('gasto', category)}</dt>
                    <dd className="mono">{formatCents(cents)}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="p-empty">No hay gastos en estas fechas</p>
            )}
            {ledger.entries.length > 0 && (
              <fieldset className="choices-group">
                <legend className="sr-only">Elige un gasto o un ingreso para corregirlo o quitarlo</legend>
                <div className="s-cols l-cols" aria-hidden="true">
                  <span>Fecha</span>
                  <span>Concepto</span>
                  <span>Forma</span>
                  <span>Importe</span>
                </div>
                <ul className="r-list">
                  {ledger.entries.map((entry) => {
                    const id = entryId(entry.entryId)
                    return (
                      <EntryRow
                        key={id}
                        id={id}
                        entry={entry}
                        today={today}
                        open={id === selected}
                        onOpen={() => setSelected(id)}
                        onCorrect={() => start(entry.kind, entry)}
                        onRemove={() => {
                          setSaved('')
                          setRemoving(entry)
                        }}
                      />
                    )
                  })}
                </ul>
              </fieldset>
            )}
            {ledger.next && (
              <div className="p-more">
                <Button variant="quiet" onClick={() => void more()}>
                  Ver más
                </Button>
              </div>
            )}
          </>
        )}
      </section>
      {ledger && <Bill ledger={ledger} range={range} />}
      {removing && (
        <RemoveDialog
          api={api}
          entry={removing}
          today={today}
          onClose={() => setRemoving(null)}
          onRemoved={() =>
            void run(async () => {
              await load(view)
              focusOn.current = entryId(removing.entryId)
              setRemoving(null)
            })
          }
        />
      )}
    </div>
  )
}
