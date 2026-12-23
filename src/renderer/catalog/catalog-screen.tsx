import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { can, type Role } from '@shared/access/policy'
import { searchProblem } from '@shared/domain/catalog-rules'
import { vehicleLabel, type VehicleOption } from '@shared/domain/fitment'
import type { Api } from '@shared/ipc/channels'
import type { CatalogItem, CatalogOptions } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { AlertRegion, StatusRegion } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { MovementScreen } from '../stock/movement-screen'
import { ListsScreen } from './lists-screen'
import { ProductForm, type FormSource, type LeaveGuard } from './product-form'
import { ProductSheet } from './product-sheet'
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
  /** Solo lo que hay que surtir (004 CA9). */
  low: boolean
}
interface Found {
  /** Consulta que dio estas piezas: los textos hablan de lo que se ve, no de lo que se está tecleando. */
  query: Query
  items: CatalogItem[]
  total: number
  universalTotal: number
  lowTotal: number
}
/** A dónde va el foco cuando la lista esté dibujada: el buscador, la pieza en esa posición o una pieza (si ya no está, la que ocupa su `place`). */
type Focus = 'search' | { index: number } | { id: string; place: number }
type View = { kind: 'list' } | { kind: 'sheet'; productId: string; notice?: string } | { kind: 'form'; source: FormSource; from: 'list' | 'sheet' } | { kind: 'lists' } | { kind: 'movement'; productId: string; movement: 'entrada' | 'conteo'; from: 'list' | 'sheet' }

const NO_FILTER: Query = { text: '', vehicle: null, categoryId: '', inactive: false, low: false }
const toInput = ({ text, vehicle, categoryId, low }: Query) => ({
  text,
  ...(low ? { low } : {}),
  ...(vehicle ? { modelId: vehicle.modelId, ...(vehicle.year === null ? {} : { year: vehicle.year }) } : {}),
  ...(categoryId ? { categoryId } : {})
})

function emptyText({ query, total }: Found): string {
  if (total > 0) return ''
  if (query.text.trim()) return `No encontramos «${query.text.trim()}»`
  if (query.inactive) return 'No hay productos inactivos'
  if (query.low) return `No hay nada por surtir${query.vehicle ? ` para ${query.vehicle.label}` : ''}`
  if (query.vehicle) return `No hay piezas registradas para ${query.vehicle.label}`
  return query.categoryId ? 'No hay piezas en esta categoría' : 'Aún no hay productos'
}

function summaryText({ query, total, universalTotal, lowTotal }: Found, category: string | undefined): string {
  if (total === 0) return ''
  const filters = `${query.text.trim() ? ` con «${query.text.trim()}»` : ''}${category ? ` en ${category}` : ''}`
  const products = `${count.format(total)} ${total === 1 ? 'producto' : 'productos'}`
  if (query.low) return `${products} por surtir${query.vehicle ? ` para ${query.vehicle.label}` : ''}${filters}`
  const low = lowTotal > 0 && !query.inactive ? ` · ${count.format(lowTotal)} por surtir` : ''
  if (!query.vehicle) return `${products}${filters}${low}`
  const pieces = total === 1 ? 'Le queda 1 pieza' : `Le quedan ${count.format(total)} piezas`
  return `${pieces}${filters}: ${count.format(total - universalTotal)} de su modelo y ${count.format(universalTotal)} para cualquier moto${low}`
}

/** Catálogo (003, candidato c2): buscar, filtrar por moto y elegir una pieza, todo con teclado. */
export function CatalogScreen({ api, role, guard }: { api: Api; role: Role; guard: LeaveGuard }) {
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
  const [view, setView] = useState<View>({ kind: 'list' })
  /** Algo cambió fuera de la lista: hay que volver a leerla al regresar. */
  const changed = useRef(false)
  /** Lista que ya quedó vieja y se está volviendo a leer: el foco espera a otra, para no caer en una pieza a punto de irse. */
  const stale = useRef<Found | null>(null)
  /** Turno de la última consulta: una respuesta de otro turno es vieja y se descarta. */
  const turn = useRef(0)

  const loadOptions = useCallback(async () => {
    const result = await call(api.getCatalogOptions())
    if (!result?.ok) return setAlert(failureText(result))
    const { models } = result.data
    setOptions(result.data)
    // La moto del filtro pudo cambiar de nombre o eliminarse en «Motos y categorías».
    setQuery((current) => {
      if (!current.vehicle) return current
      const { modelId, year, label } = current.vehicle
      const model = models.find((m) => m.id === modelId)
      if (!model) return { ...current, vehicle: null }
      const updated = vehicleLabel(model, year)
      return updated === label ? current : { ...current, vehicle: { modelId, year, label: updated } }
    })
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(loadOptions)
  }, [loadOptions])

  const search = useCallback(
    async (asked: Query, previous: CatalogItem[] = [], atLeast = 0) => {
      const mine = ++turn.current
      let items = previous
      for (;;) {
        const input = { ...toInput(asked), offset: items.length }
        const result = await call(asked.inactive ? api.searchInactiveProducts(input) : api.searchProducts(input))
        if (mine !== turn.current) return
        if (!result?.ok) {
          // Sin lista nueva, el foco vuelve con la que hay.
          stale.current = null
          setFound((current) => current && { ...current })
          return setAlert(failureText(result))
        }
        items = [...items, ...result.data.items]
        if (items.length < Math.min(atLeast, result.data.total) && result.data.items.length > 0) continue
        setAlert('')
        return setFound({ ...result.data, query: asked, items })
      }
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
  // Con el dibujo, como los atajos: lo que se teclea al volver ya cae en su sitio.
  useLayoutEffect(() => {
    const target = focus.current
    if (target === null || view.kind !== 'list' || (found && found === stale.current)) return
    if (target === 'search') {
      strip.current?.search()
      focus.current = null
    } else if (found) {
      const item = 'id' in target ? (found.items.find(({ id }) => id === target.id) ?? found.items[Math.min(target.place, found.items.length - 1)]) : found.items[target.index]
      const row = item && document.getElementById(pieceId(item.id))
      if (row) row.focus()
      else strip.current?.search()
      focus.current = null
    }
  }, [found, view])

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

  const openSheet = (item: CatalogItem) => {
    setSelected(item.id)
    setStatus('')
    setView({ kind: 'sheet', productId: item.id })
  }
  const openForm = (source: FormSource, from: 'list' | 'sheet' = 'list') => {
    setStatus('')
    setView({ kind: 'form', source, from })
  }
  const markChanged = () => {
    changed.current = true
  }
  /** Vuelve a la lista como estaba, con el foco en la pieza; si ya no aparece, en la que ocupa su lugar, o en buscar si no queda ninguna. */
  async function backToList(productId?: string) {
    focus.current = productId === undefined ? 'search' : { id: productId, place: items.findIndex(({ id }) => id === productId) }
    setView({ kind: 'list' })
    if (!changed.current) return
    changed.current = false
    stale.current = found
    void loadOptions()
    await search(query, [], items.length)
  }

  const shown = found?.query ?? query
  const isEmpty = found?.total === 0 && !shown.inactive && !shown.low && !shown.vehicle && !shown.categoryId && !shown.text.trim()
  const clearVehicle = () => {
    focus.current = null
    change({ vehicle: null })
    strip.current?.search()
  }
  const toggleInactive = () => {
    change({ inactive: !query.inactive, low: false })
    strip.current?.search()
  }
  const toggleLow = query.inactive || isEmpty
    ? undefined
    : () => {
        change({ low: !query.low })
        strip.current?.search()
      }

  /** Va a un campo de la franja. Lo pide quien atiende: ya no se mueve el foco a la pieza que se esperaba. */
  const goTo = (field: 'search' | 'vehicle' | 'category') => {
    focus.current = null
    strip.current?.[field]()
  }
  const editable = manage && chosen?.active ? chosen : undefined
  const openNew = manage && !query.inactive ? () => openForm({ mode: 'new' }) : undefined
  const openMovement = (productId: string, movement: 'entrada' | 'conteo', from: 'list' | 'sheet' = 'list') => {
    setStatus('')
    setView({ kind: 'movement', productId, movement, from })
  }
  const openLists = () => {
    setStatus('')
    setView({ kind: 'lists' })
  }
  useShortcuts({
    'Ctrl+N': openNew,
    'Alt+M': manage ? openLists : undefined,
    'Alt+E': editable && (() => openForm({ mode: 'edit', productId: editable.id })),
    'Ctrl+D': editable && (() => openForm({ mode: 'duplicate', productId: editable.id })),
    F6: toggleLow,
    F7: editable && (() => openMovement(editable.id, 'entrada')),
    F8: editable && (() => openMovement(editable.id, 'conteo')),
    F2: () => goTo('search'),
    F3: () => goTo('vehicle'),
    F4: () => goTo('category'),
    'Alt+Q': query.vehicle ? clearVehicle : undefined,
    'Alt+I': manage ? toggleInactive : undefined,
    'Alt+R': manage && chosen && !chosen.active ? () => void reactivate(chosen) : undefined
  }, view.kind === 'list')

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
      onOpen={() => openSheet(item)}
      stockActions={
        manage &&
        item.active && (
          <>
            <Button variant="stock" shortcut="F7" onClick={() => openMovement(item.id, 'entrada')}>
              Entrada
            </Button>
            <Button variant="stock" shortcut="F8" onClick={() => openMovement(item.id, 'conteo')}>
              Ajuste
            </Button>
          </>
        )
      }
    >
      <Button variant="row" shortcut="Enter" onClick={() => openSheet(item)}>
        Ver ficha
      </Button>
      {manage && item.active && (
        <>
          <Button variant="row" shortcut="Alt+E" onClick={() => openForm({ mode: 'edit', productId: item.id })}>
            Editar
          </Button>
          <Button variant="row" shortcut="Ctrl+D" onClick={() => openForm({ mode: 'duplicate', productId: item.id })}>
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

  if (view.kind === 'sheet')
    return (
      <ProductSheet
        api={api}
        productId={view.productId}
        manage={manage}
        notice={view.notice}
        onBack={() => void backToList(view.productId)}
        onEdit={() => openForm({ mode: 'edit', productId: view.productId }, 'sheet')}
        onDuplicate={() => openForm({ mode: 'duplicate', productId: view.productId }, 'sheet')}
        onMove={(movement) => openMovement(view.productId, movement, 'sheet')}
        onChanged={markChanged}
      />
    )
  if (view.kind === 'lists') return <ListsScreen api={api} options={options} onReload={loadOptions} onChanged={markChanged} onBack={() => void backToList()} />
  if (view.kind === 'movement') {
    const { productId, movement, from } = view
    return (
      <MovementScreen
        api={api}
        productId={productId}
        kind={movement}
        guard={guard}
        onBack={() => (from === 'sheet' ? setView({ kind: 'sheet', productId }) : void backToList(productId))}
        onChanged={markChanged}
        onSaved={(notice) => (from === 'sheet' ? setView({ kind: 'sheet', productId, notice }) : void backToList(productId).then(() => setStatus(notice)))}
      />
    )
  }
  if (view.kind === 'form') {
    const { source, from } = view
    const origin = source.mode === 'new' ? undefined : source.productId
    return (
      <ProductForm
        api={api}
        source={source}
        options={options}
        guard={guard}
        onModelAdded={loadOptions}
        onCancel={() => (from === 'sheet' && origin !== undefined ? setView({ kind: 'sheet', productId: origin }) : void backToList(origin))}
        onChanged={markChanged}
        onSaved={(productId) => {
          setSelected(productId)
          setView({ kind: 'sheet', productId, notice: 'Producto guardado.' })
        }}
      />
    )
  }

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
            <h1 id="catalogo-titulo">{shown.inactive ? 'Productos inactivos' : shown.low ? 'Por surtir' : (shown.vehicle?.label ?? 'Catálogo')}</h1>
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
            {!shown.inactive && !isEmpty && (
              <Button variant="secondary" shortcut="F6" onClick={toggleLow}>
                {query.low ? 'Ver todo' : 'Ver por surtir'}
              </Button>
            )}
            {manage && !shown.inactive && (
              <Button variant={isEmpty ? 'primary' : 'quiet'} shortcut="Ctrl+N" onClick={openNew}>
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
              <Button variant="row" shortcut="Alt+M" onClick={openLists}>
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
