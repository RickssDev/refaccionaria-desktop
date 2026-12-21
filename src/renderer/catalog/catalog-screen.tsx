import { useCallback, useEffect, useRef, useState } from 'react'
import { can, type Role } from '@shared/access/policy'
import { searchProblem } from '@shared/domain/catalog-rules'
import type { VehicleOption } from '@shared/domain/fitment'
import type { Api } from '@shared/ipc/channels'
import type { CatalogItem, CatalogOptions } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { AlertRegion, StatusRegion } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { PieceColumns, pieceId, PieceRow } from './piece-row'
import { SearchStrip, type SearchStripFocus } from './search-strip'

/** Espera sin teclear antes de buscar. */
const TYPING_MS = 120
const count = new Intl.NumberFormat('es-MX')

interface Query {
  text: string
  vehicle: VehicleOption | null
  categoryId: string
  inactive: boolean
}
interface Found {
  /** Consulta que dio estas piezas: los textos hablan de lo que se ve, no de lo que se está tecleando. */
  query: Query
  items: CatalogItem[]
  total: number
  universalTotal: number
}
/** A dónde va el foco cuando la lista esté dibujada: el buscador o la pieza en esa posición. */
type Focus = 'search' | { index: number }

const NO_FILTER: Query = { text: '', vehicle: null, categoryId: '', inactive: false }
const toInput = ({ text, vehicle, categoryId }: Query) => ({
  text,
  ...(vehicle ? { modelId: vehicle.modelId, ...(vehicle.year === null ? {} : { year: vehicle.year }) } : {}),
  ...(categoryId ? { categoryId } : {})
})

function emptyText({ query, total }: Found): string {
  if (total > 0) return ''
  if (query.text.trim()) return `No encontramos «${query.text.trim()}»`
  if (query.inactive) return 'No hay productos inactivos'
  if (query.vehicle) return `No hay piezas registradas para ${query.vehicle.label}`
  return query.categoryId ? 'No hay piezas en esta categoría' : 'Aún no hay productos'
}

function summaryText({ query, total, universalTotal }: Found, category: string | undefined): string {
  if (total === 0) return ''
  const filters = `${query.text.trim() ? ` con «${query.text.trim()}»` : ''}${category ? ` en ${category}` : ''}`
  if (!query.vehicle) return `${count.format(total)} ${total === 1 ? 'producto' : 'productos'}${filters}`
  const pieces = total === 1 ? 'Le queda 1 pieza' : `Le quedan ${count.format(total)} piezas`
  return `${pieces}${filters}: ${count.format(total - universalTotal)} de su modelo y ${count.format(universalTotal)} para cualquier moto`
}

/** Catálogo (003, candidato c2): buscar, filtrar por moto y elegir una pieza, todo con teclado. */
export function CatalogScreen({ api, role }: { api: Api; role: Role }) {
  const manage = can(role, 'catalog.manage')
  const [query, setQuery] = useState(NO_FILTER)
  const [found, setFound] = useState<Found | null>(null)
  const [options, setOptions] = useState<CatalogOptions>({ categories: [], models: [] })
  const [selected, setSelected] = useState<string>()
  const [status, setStatus] = useState('')
  const [alert, setAlert] = useState('')
  const strip = useRef<SearchStripFocus>(null)
  const focus = useRef<Focus | null>('search')
  const wait = useRef(0)
  /** Turno de la última consulta: una respuesta de otro turno es vieja y se descarta. */
  const turn = useRef(0)

  const loadOptions = useCallback(async () => {
    const result = await call(api.getCatalogOptions())
    if (result?.ok) setOptions(result.data)
    else setAlert(failureText(result))
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(loadOptions)
  }, [loadOptions])

  const search = useCallback(
    async (asked: Query, previous: CatalogItem[] = []) => {
      const mine = ++turn.current
      const input = { ...toInput(asked), offset: previous.length }
      const result = await call(asked.inactive ? api.searchInactiveProducts(input) : api.searchProducts(input))
      if (mine !== turn.current) return
      if (!result?.ok) return setAlert(failureText(result))
      setAlert('')
      setFound({ ...result.data, query: asked, items: [...previous, ...result.data.items] })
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

  const items = found?.items ?? []
  const chosen = items.find((item) => item.id === selected)
  useEffect(() => {
    const target = focus.current
    if (target === null) return
    if (target === 'search') {
      strip.current?.search()
      focus.current = null
    } else if (found) {
      const item = found.items[target.index]
      const row = item && document.getElementById(pieceId(item.id))
      if (row) row.focus()
      else strip.current?.search()
      focus.current = null
    }
  }, [found])

  const change = (part: Partial<Query>) => {
    setStatus('')
    setQuery((current) => ({ ...current, ...part }))
  }
  /** ↓ o `Enter` en el buscador: a la pieza elegida o a la primera, sin esperar a la pausa de teclear. */
  function enterList() {
    if (problem || !found) return
    const id = (chosen ?? items[0])?.id
    if (found.query === query) return id === undefined ? undefined : document.getElementById(pieceId(id))?.focus()
    focus.current = { index: 0 }
    void search(query)
  }
  function loadMore() {
    if (!found) return
    focus.current = { index: found.items.length }
    void search(found.query, found.items)
  }
  async function reactivate(item: CatalogItem) {
    const result = await call(api.setProductActive({ productId: item.id, active: true }))
    if (!result?.ok) return setAlert(failureText(result))
    focus.current = { index: 0 }
    await search(query)
    setStatus(`${item.name} ya está en el catálogo.`)
  }

  const shown = found?.query ?? query
  const isEmpty = found?.total === 0 && !shown.inactive && !shown.vehicle && !shown.categoryId && !shown.text.trim()
  const clearVehicle = () => {
    focus.current = null
    change({ vehicle: null })
    strip.current?.search()
  }
  const toggleInactive = () => {
    change({ inactive: !query.inactive })
    strip.current?.search()
  }

  useShortcuts({
    F2: () => strip.current?.search(),
    F3: () => strip.current?.vehicle(),
    F4: () => strip.current?.category(),
    'Alt+Q': query.vehicle ? clearVehicle : undefined,
    'Alt+I': manage ? toggleInactive : undefined,
    'Alt+R': manage && chosen && !chosen.active ? () => void reactivate(chosen) : undefined
  })

  const filtered = Boolean(shown.vehicle) && !shown.inactive
  const own = filtered ? items.filter((item) => !item.universal) : items
  const universal = filtered ? items.filter((item) => item.universal) : []
  const row = (item: CatalogItem) => (
    <PieceRow
      key={item.id}
      item={item}
      modelId={filtered ? shown.vehicle?.modelId : undefined}
      checked={item.id === selected}
      onSelect={() => setSelected(item.id)}
      onOpen={() => undefined}
    >
      <Button variant="row" shortcut="Enter">
        Ver ficha
      </Button>
      {manage && item.active && (
        <>
          <Button variant="row" shortcut="Alt+E">
            Editar
          </Button>
          <Button variant="row" shortcut="Ctrl+D">
            Duplicar
          </Button>
        </>
      )}
      {manage && !item.active && (
        <Button variant="row" shortcut="Alt+R" onClick={() => void reactivate(item)}>
          Reactivar
        </Button>
      )}
    </PieceRow>
  )

  return (
    <>
      <SearchStrip
        text={query.text}
        error={problem}
        vehicle={query.vehicle}
        categoryId={query.categoryId}
        options={options}
        focusRef={strip}
        onText={(text) => {
          wait.current = TYPING_MS
          change({ text })
        }}
        onVehicle={(vehicle) => change({ vehicle })}
        onCategory={(categoryId) => change({ categoryId })}
        onEnterList={enterList}
      />
      <section className="nota nota--wide" aria-labelledby="catalogo-titulo" aria-busy={found === null || undefined}>
        <div className="nota__head">
          <div>
            <h1 id="catalogo-titulo">{shown.inactive ? 'Productos inactivos' : (shown.vehicle?.label ?? 'Catálogo')}</h1>
            <p role="status" className="muted p-summary">
              {found && summaryText(found, options.categories.find((c) => c.id === shown.categoryId)?.name)}
            </p>
          </div>
          <div className="p__actions">
            {query.vehicle && (
              <Button variant="quiet" shortcut="Alt+Q" onClick={clearVehicle}>
                Quitar moto
              </Button>
            )}
            {manage && !shown.inactive && (
              <Button variant={isEmpty ? 'primary' : 'quiet'} shortcut="Ctrl+N">
                Agregar producto
              </Button>
            )}
          </div>
        </div>
        <StatusRegion tone="success">{status || undefined}</StatusRegion>
        <AlertRegion>{alert || undefined}</AlertRegion>
        <p role="status" className="p-empty">
          {found && emptyText(found)}
        </p>
        {items.length > 0 && (
          <fieldset className="choices-group">
            <legend className="sr-only">Elige una pieza</legend>
            <PieceColumns filtered={filtered} />
            <ul className="r-list">{own.map(row)}</ul>
            {universal.length > 0 && (
              <>
                <div className="p-group">
                  <h2>Universal</h2>
                  <p className="small muted">Sirven en cualquier moto: confirma la medida con el cliente.</p>
                </div>
                <ul className="r-list">{universal.map(row)}</ul>
              </>
            )}
          </fieldset>
        )}
        {found && items.length < found.total && (
          <div className="p-more">
            <Button variant="quiet" onClick={loadMore}>
              Ver más
            </Button>
            <span className="small muted">
              Se ven {count.format(items.length)} de {count.format(found.total)}
            </span>
          </div>
        )}
        <div className="nota__foot small muted">
          <span>
            {items.length > 0 && (
              <>
                <kbd>↑</kbd> <kbd>↓</kbd> elegir pieza
              </>
            )}
          </span>
          {manage && (
            <span className="p__actions">
              <Button variant="row" shortcut="Alt+M">
                Motos y categorías
              </Button>
              <Button variant="row" shortcut="Alt+I" onClick={toggleInactive}>
                {query.inactive ? 'Ver activos' : 'Ver inactivos'}
              </Button>
            </span>
          )}
        </div>
      </section>
    </>
  )
}
