import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { can, type Role } from '@shared/access/policy'
import { searchProblem } from '@shared/domain/catalog-rules'
import type { VehicleOption } from '@shared/domain/fitment'
import { formatCents } from '@shared/domain/money'
import { pricePer } from '@shared/domain/quantity'
import { formatFolio, noteProblem, noteTotal, unavailable, type NoteLine } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { CatalogItem, CatalogOptions } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { BackupNotice, useBackupNotice } from '../backups/backup-notice'
import { count } from '../catalog/catalog-text'
import type { LeaveGuard } from '../catalog/product-form'
import { SearchStrip, type SearchStripFocus } from '../catalog/search-strip'
import { Button } from '../components/button'
import { AlertRegion, StatusRegion } from '../components/notice'
import { StockAmount } from '../stock/stock-amount'
import { focusProblem, NoteSheet, ReadOnlyNote } from './note-sheet'
import { PaymentPanel, SaleDone, type FinishedSale } from './payment-panel'
import { PriceDialog } from './price-dialog'
import type { Note } from './use-note'

/** Espera sin teclear antes de buscar. */
const TYPING_MS = 120

interface Query {
  text: string
  vehicle: VehicleOption | null
  categoryId: string
}
interface Found {
  query: Query
  items: CatalogItem[]
  total: number
}
const NO_FILTER: Query = { text: '', vehicle: null, categoryId: '' }
const addId = (productId: string) => `agregar-${productId}`

const FITS_SHOWN = 3
/** «FT150 · DT150»: lo justo para no equivocarse de pieza; años y marca están en el catálogo. */
function fitsText({ universal, fitments }: CatalogItem): string {
  if (universal) return 'Universal'
  const names = [...new Set(fitments.map((f) => f.model))]
  const more = names.length - FITS_SHOWN
  return names.slice(0, FITS_SHOWN).join(' · ') + (more > 0 ? ` y ${more} más` : '')
}

/** Renglón para vender (system.md): si no se puede vender, en lugar del botón dice por qué (CA3). */
function PickRow({ item, inNote, onAdd }: { item: CatalogItem; inNote?: string; onAdd: () => void }) {
  const reason = unavailable(item)
  const fits = fitsText(item)
  return (
    <li className={inNote === undefined ? 'pick__row' : 'pick__row pick__row--in'}>
      <span>
        <span className="p__name">{item.name}</span>
        <span className="p__sub small muted">
          <span className="mono">{item.code}</span>
          {item.partNumber && (
            <>
              {' '}
              · <span className="mono">{item.partNumber}</span>
            </>
          )}
          {item.size && (
            <>
              {' '}
              · <span className="mono">{item.size}</span>
            </>
          )}
          {fits && ` · ${fits}`}
          {inNote !== undefined && (
            <>
              {' '}
              · <span className="pick__in">En la nota: {inNote}</span>
            </>
          )}
        </span>
      </span>
      <StockAmount item={item} />
      <span className="mono">
        <span className="sr-only">Anaquel </span>
        {item.location ?? '—'}
      </span>
      <span className="p__price">
        <span className="mono">{formatCents(item.priceCents)}</span>
        {pricePer(item.unit) && <span className="p__per small muted"> {pricePer(item.unit)}</span>}
      </span>
      {reason ? (
        <span className="pick__no">{reason}</span>
      ) : (
        <button type="button" id={addId(item.id)} className="button button--stock" aria-label={`Agregar ${item.name}`} onClick={onAdd}>
          <span>Agregar</span>
        </button>
      )}
    </li>
  )
}

/** Búsqueda del mostrador: la misma del catálogo, con «Agregar» en cada pieza (CA1). */
function Picker({ api, note, backupTexts, onBackups, focusRef }: { api: Api; note: Note; backupTexts: string[]; onBackups: () => void; focusRef: React.RefObject<SearchStripFocus | null> }) {
  const [query, setQuery] = useState(NO_FILTER)
  const [found, setFound] = useState<Found | null>(null)
  const [options, setOptions] = useState<CatalogOptions>({ categories: [], models: [] })
  const [alert, setAlert] = useState('')
  const [refused, setRefused] = useState('')
  const turn = useRef(0)
  const wait = useRef(0)
  /** Posición de la pieza que espera el foco: tras `Enter` en el buscador o «Ver más». */
  const focusAt = useRef<number | null>(null)

  useEffect(() => {
    void Promise.resolve().then(async () => {
      const result = await call(api.getCatalogOptions())
      if (result?.ok) setOptions(result.data)
      else setAlert(failureText(result))
    })
  }, [api])
  const search = useCallback(
    async (asked: Query, previous: CatalogItem[] = []) => {
      const mine = ++turn.current
      const { text, vehicle, categoryId } = asked
      const result = await call(
        api.searchProducts({
          text,
          offset: previous.length,
          ...(vehicle ? { modelId: vehicle.modelId, ...(vehicle.year === null ? {} : { year: vehicle.year }) } : {}),
          ...(categoryId ? { categoryId } : {})
        })
      )
      if (mine !== turn.current) return
      if (!result?.ok) return setAlert(failureText(result))
      setAlert('')
      setFound({ query: asked, items: [...previous, ...result.data.items], total: result.data.total })
    },
    [api]
  )
  const problem = searchProblem(query.text)
  useEffect(() => {
    turn.current++
    if (searchProblem(query.text)) return
    const timer = setTimeout(() => void search(query), wait.current)
    wait.current = 0
    return () => clearTimeout(timer)
  }, [query, search])
  useLayoutEffect(() => {
    if (focusAt.current === null || !found) return
    const next = found.items.slice(focusAt.current).find((item) => !unavailable(item))
    focusAt.current = null
    if (next) document.getElementById(addId(next.id))?.focus()
  }, [found])

  const change = (part: Partial<Query>) => {
    setRefused('')
    setQuery((current) => ({ ...current, ...part }))
  }
  /** `Enter` en el buscador: al primer «Agregar», sin esperar a la pausa de teclear. */
  const enterList = () => {
    if (problem || !found) return
    focusAt.current = 0
    if (found.query === query) setFound({ ...found })
    else void search(query)
  }
  const add = (item: CatalogItem) => {
    const { ok, text } = note.add(item)
    setRefused(ok ? '' : text)
  }

  return (
    <div>
      <BackupNotice texts={backupTexts} onOpen={onBackups} />
      <SearchStrip
        text={query.text}
        error={problem}
        vehicle={query.vehicle}
        categoryId={query.categoryId}
        options={options}
        focusRef={focusRef}
        onText={(text) => {
          wait.current = TYPING_MS
          change({ text })
        }}
        onVehicle={(vehicle) => change({ vehicle })}
        onCategory={(categoryId) => change({ categoryId })}
        onEnterList={enterList}
        onFocus={() => {
          focusAt.current = null
        }}
      />
      <section className="pick" aria-label="Piezas encontradas" aria-busy={found === null || undefined}>
        <AlertRegion>{alert || refused || undefined}</AlertRegion>
        {found && found.items.length > 0 && (
          <>
            <div className="pick__cols" aria-hidden="true">
              <span>Pieza</span>
              <span>Hay</span>
              <span>Anaquel</span>
              <span>Precio</span>
              <span />
            </div>
            <ul className="r-list">
              {found.items.map((item) => (
                <PickRow key={item.id} item={item} inNote={note.quantityOf(item.id)} onAdd={() => add(item)} />
              ))}
            </ul>
          </>
        )}
        <div className="pick__foot small muted">
          <p role="status">{found && (found.total === 0 ? (found.query.text.trim() || found.query.vehicle || found.query.categoryId ? 'Ninguna pieza coincide. Prueba con menos letras o quita la moto.' : 'Aún no hay productos en el catálogo.') : found.total === 1 ? '1 pieza' : `${count.format(found.total)} piezas`)}</p>
          {found && found.items.length < found.total && (
            <Button
              variant="row"
              onClick={() => {
                focusAt.current = found.items.length
                void search(found.query, found.items)
              }}
            >
              Ver más
            </Button>
          )}
        </div>
      </section>
    </div>
  )
}

type Stage = { kind: 'note' } | { kind: 'pay' } | { kind: 'done'; sale: FinishedSale; lines: NoteLine[] }

/** Mostrador (008, candidato c1): buscar y agregar a la izquierda, la nota siempre a la derecha. */
export function CounterScreen({ api, role, note, guard, onSales, onBackups }: { api: Api; role: Role; note: Note; guard: LeaveGuard; onSales: () => void; onBackups: () => void }) {
  const discounts = can(role, 'sales.discount')
  const backupTexts = useBackupNotice(api, can(role, 'backups.manage')) ?? []
  const [stage, setStage] = useState<Stage>({ kind: 'note' })
  const [checking, setChecking] = useState(false)
  const [alert, setAlert] = useState('')
  /** Pieza cuyo precio se está cambiando. */
  const [pricing, setPricing] = useState<string | null>(null)
  const strip = useRef<SearchStripFocus>(null)
  const saving = useRef(false)
  const focusSearch = useCallback(() => strip.current?.search(), [])
  const { refresh } = note

  useEffect(() => {
    guard.watch(() => (saving.current ? 'saving' : 'clean'))
    return () => guard.watch(null)
  }, [guard])
  // Al volver al mostrador, la nota se compara con lo que hay ahora (CA8).
  useEffect(() => {
    void Promise.resolve().then(refresh)
  }, [refresh])
  useLayoutEffect(() => {
    if (stage.kind === 'note') focusSearch()
  }, [stage.kind, focusSearch])
  /** De vuelta a la nota porque algo cambió: el foco va a lo que hay que corregir. */
  const review = useRef(false)
  useEffect(() => {
    if (!review.current || stage.kind !== 'note') return
    review.current = false
    focusProblem(note.lines)
  }, [stage, note.lines])

  const pay = async () => {
    if (checking) return
    setChecking(true)
    setAlert('')
    const { failure, changes, lines } = await refresh()
    setChecking(false)
    if (failure) return setAlert(failure)
    // Lo que cambió se ve antes de pedir el dinero; lo que no se puede vender se corrige.
    if (noteProblem(lines)) return focusProblem(lines)
    if (changes.length > 0) return
    note.dismissWarning()
    setStage({ kind: 'pay' })
  }
  const paying = stage.kind === 'pay'
  const priced = note.lines.find((l) => l.productId === pricing)
  const openPrice = async (line: NoteLine) => {
    await refresh() // el costo y el precio de ahora, para avisar si queda por debajo
    setPricing(line.productId)
  }

  return (
    <div className="counter">
      <p role="status" className="sr-only">
        {note.message}
      </p>
      {stage.kind === 'done' ? (
        <SaleDone sale={stage.sale} onSales={onSales} onNew={() => setStage({ kind: 'note' })} />
      ) : paying ? (
        <PaymentPanel
          totalCents={noteTotal(note.lines)}
          onSave={note.save}
          onSaving={(value) => {
            saving.current = value
          }}
          onDone={(sale) => {
            setStage({ kind: 'done', sale, lines: note.lines })
            note.clear()
          }}
          onChanged={() => {
            review.current = true
            setStage({ kind: 'note' })
          }}
          onBack={() => setStage({ kind: 'note' })}
        />
      ) : (
        <div>
          <h1 className="sr-only">Mostrador</h1>
          <Picker api={api} note={note} backupTexts={backupTexts} onBackups={onBackups} focusRef={strip} />
        </div>
      )}
      <div className="counter__note">
        {stage.kind === 'done' ? (
          <ReadOnlyNote lines={stage.lines} totalCents={stage.sale.totalCents} folio={formatFolio(stage.sale.folio)} />
        ) : paying ? (
          <ReadOnlyNote lines={note.lines} totalCents={noteTotal(note.lines)} />
        ) : (
          <>
            <StatusRegion tone="warning">{note.warning || undefined}</StatusRegion>
            <AlertRegion>{alert || undefined}</AlertRegion>
            <NoteSheet note={note} checking={checking} onPrice={discounts ? (line) => void openPrice(line) : undefined} onPay={() => void pay()} onEmpty={focusSearch} />
          </>
        )}
      </div>
      {priced && (
        <PriceDialog
          line={priced}
          onSave={(cents) => {
            note.setPrice(priced.productId, cents)
            setPricing(null)
          }}
          onClose={() => setPricing(null)}
        />
      )}
    </div>
  )
}
