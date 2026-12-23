import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { checkProduct, type ProductDraft, type ProductField, type ProductProblems } from '@shared/domain/catalog-rules'
import { maxYear } from '@shared/domain/fitment'
import { centsToInput, formatCents, parseCents } from '@shared/domain/money'
import { pricePer, quantityToInput, UNITS, type Unit } from '@shared/domain/quantity'
import type { Api } from '@shared/ipc/channels'
import type { CatalogOptions, CreateProductResult, Product, ProductWarning, UpdateProductResult } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion, StatusRegion } from '../components/notice'
import { SelectField } from '../components/select-field'
import { useShortcuts } from '../components/use-shortcuts'
import { useSingleRun } from '../components/use-single-run'
import { FitmentsEditor, type FitmentsEditorHandle } from './fitments-editor'

export type FormSource = { mode: 'new' } | { mode: 'edit' | 'duplicate'; productId: string }

export type CaptureState = 'clean' | 'changed' | 'saving'

/** Lo que el marco ofrece a una captura para no perder cambios al salir (CA5). */
export interface LeaveGuard {
  /** Registra cómo saber en qué está la captura; `null` al cerrarla. */
  watch: (state: (() => CaptureState) | null) => void
  /** Sale con `action`; si hay cambios, antes pregunta. Durante un guardado no hace nada: lo escrito aún no es ni guardado ni descartable. */
  leave: (action: () => void) => void
}

const blank = (code: string): ProductDraft => ({
  code,
  name: '',
  categoryId: '',
  partNumber: '',
  brand: '',
  size: '',
  location: '',
  notes: '',
  price: '',
  cost: '',
  unit: 'pieza',
  minimum: '',
  universal: false,
  fitments: []
})
const toDraft = (p: Product): ProductDraft => ({
  code: p.code,
  name: p.name,
  categoryId: p.categoryId,
  partNumber: p.partNumber ?? '',
  brand: p.brand ?? '',
  size: p.size ?? '',
  location: p.location ?? '',
  notes: p.notes ?? '',
  price: centsToInput(p.priceCents),
  cost: p.costCents === null ? '' : centsToInput(p.costCents),
  unit: p.unit,
  minimum: p.minMilli === null ? '' : quantityToInput(p.minMilli),
  universal: p.universal,
  fitments: p.fitments.map(({ modelId, yearFrom, yearTo }) => ({ modelId, yearFrom, yearTo }))
})

const UNIT_OPTIONS = UNITS.map((id) => ({ id, name: id[0]!.toUpperCase() + id.slice(1) }))

/** Orden de lectura: el foco va al primer campo con problema. */
const ORDER: ProductField[] = ['name', 'categoryId', 'code', 'price', 'cost', 'unit', 'minimum', 'location', 'partNumber', 'brand', 'size', 'notes', 'fitments']

/** Alta, edición y duplicado (CA5–CA8). El main repite todas las reglas; aquí se avisa junto al campo. */
export function ProductForm({
  api,
  source,
  options,
  guard,
  onModelAdded,
  onCancel,
  onChanged,
  onSaved
}: {
  api: Api
  source: FormSource
  options: CatalogOptions
  guard: LeaveGuard
  onModelAdded: () => Promise<void>
  onCancel: () => void
  /** Se guardó algo que la lista debe volver a leer. */
  onChanged: () => void
  onSaved: (productId: string) => void
}) {
  const editing = source.mode === 'edit'
  const productId = source.mode === 'new' ? undefined : source.productId
  const [initial, setInitial] = useState<ProductDraft | null>(null)
  const [draft, setDraft] = useState<ProductDraft | null>(null)
  /** Ya tiene movimientos: su unidad se lee, no se elige (004 CA2). */
  const [unitFixed, setUnitFixed] = useState(false)
  /** Cuenta las capturas seguidas: cada una empieza con el editor de compatibilidades limpio. */
  const [round, setRound] = useState(0)
  const [problems, setProblems] = useState<ProductProblems>({})
  /** Avisos y la captura exacta que los causó: guardar otra vez sin cambios los acepta. */
  const [warned, setWarned] = useState<{ draft: ProductDraft; warnings: ProductWarning[] } | null>(null)
  const [status, setStatus] = useState('')
  const [alert, setAlert] = useState('')
  const elements = useRef<Partial<Record<ProductField, HTMLElement | null>>>({})
  const editor = useRef<FitmentsEditorHandle>(null)
  const { busy, isRunning, run } = useSingleRun()

  const load = useCallback(async () => {
    let start = blank('')
    if (productId !== undefined) {
      const result = await call(api.getProduct({ productId }))
      if (!result?.ok) return setAlert(failureText(result))
      if (result.data.status === 'not-found') return setAlert('Ese producto ya no está en el catálogo.')
      start = toDraft(result.data.product)
      setUnitFixed(editing && result.data.product.stockMilli !== null)
    }
    if (!editing) {
      const next = await call(api.getNextCode())
      if (!next?.ok) return setAlert(failureText(next))
      start = { ...start, code: next.data.code, partNumber: '' }
    }
    setInitial(start)
    setDraft(start)
    setRound((n) => n + 1)
  }, [api, productId, editing])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  // Al empezar cada captura, el foco va a Nombre, antes de que se pueda escribir en otro campo.
  useLayoutEffect(() => {
    if (round > 0) elements.current.name?.focus()
  }, [round])

  const { watch } = guard
  useEffect(() => {
    watch(() => {
      if (isRunning()) return 'saving'
      return (draft !== null && JSON.stringify(draft) !== JSON.stringify(initial)) || editor.current?.pending() === true ? 'changed' : 'clean'
    })
    return () => watch(null)
  }, [watch, isRunning, draft, initial])

  function change(part: Partial<ProductDraft>) {
    setDraft((current) => current && { ...current, ...part })
    setProblems((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in part))))
    setWarned(null)
    setStatus('')
  }
  function show(found: ProductProblems) {
    setProblems(found)
    const first = ORDER.find((field) => found[field])
    if (first) elements.current[first]?.focus()
  }

  async function save(another: boolean) {
    if (!draft) return
    setStatus('')
    setAlert('')
    const checked = checkProduct(draft, maxYear(new Date()))
    if (!checked.ok) return show(checked.fields)
    if (editor.current?.complete() === false) return
    const input = { product: draft, accepted: warned?.draft === draft }
    const result = await call<CreateProductResult | UpdateProductResult>(
      editing && productId !== undefined ? api.updateProduct({ productId, ...input }) : api.createProduct(input)
    )
    if (!result?.ok) return setAlert(failureText(result))
    const data = result.data
    if (data.status === 'invalid') return show(data.fields)
    if (data.status === 'duplicate-code') return show({ code: `Ese código ya lo tiene ${data.code} · ${data.name}${data.active ? '' : ' (inactivo)'}.` })
    if (data.status === 'confirm') {
      setProblems({})
      setWarned({ draft, warnings: data.warnings })
      return elements.current[data.warnings[0]?.kind === 'duplicate-part' ? 'partNumber' : 'price']?.focus()
    }
    onChanged()
    if (!another) return onSaved('id' in data ? data.id : productId!)
    setProblems({})
    setWarned(null)
    const saved = `Guardado: ${draft.code.trim()} · ${draft.name.trim()}`
    const next = await call(api.getNextCode())
    const start = blank(next?.ok ? next.data.code : '')
    setInitial(start)
    setDraft(start)
    setRound((n) => n + 1)
    setStatus(saved)
  }

  const cancel = () => guard.leave(onCancel)
  useShortcuts({
    Escape: cancel,
    'Ctrl+G': () => void run(() => save(false)),
    'Ctrl+Shift+G': editing ? undefined : () => void run(() => save(true))
  })

  const title = editing ? 'Editar producto' : 'Producto nuevo'
  if (!draft)
    return (
      <section className="nota nota--wide" aria-labelledby="captura-titulo" aria-busy={!alert || undefined}>
        <div className="nota__head">
          <h1 id="captura-titulo">{title}</h1>
        </div>
        <AlertRegion>{alert || undefined}</AlertRegion>
        <div className="end">
          <Button variant="quiet" shortcut="Esc" onClick={cancel}>
            Volver
          </Button>
        </div>
      </section>
    )

  const text = (
    field: Exclude<ProductField, 'categoryId' | 'fitments'>,
    label: string,
    more: { mono?: boolean; warning?: string; readOnly?: boolean; hint?: string; value?: string } = {}
  ) => (
    <Field
      label={label}
      type="text"
      value={draft[field]}
      onChange={(value) => change({ [field]: value })}
      error={problems[field]}
      inputRef={(element) => {
        elements.current[field] = element
      }}
      {...more}
    />
  )
  const warnings = warned?.warnings ?? []
  const samePart = warnings.find((w) => w.kind === 'duplicate-part')
  const price = parseCents(draft.price)
  const per = pricePer(draft.unit)
  const details = [options.categories.find((c) => c.id === draft.categoryId)?.name, draft.size.trim(), draft.location.trim() && `anaquel ${draft.location.trim()}`].filter(Boolean)

  return (
    // Sin <form>: `Enter` no guarda, y el navegador no entrega el `submit` de un diálogo anidado en otro formulario.
    <section className="nota nota--wide" aria-labelledby="captura-titulo">
      <div className="nota__head">
        <h1 id="captura-titulo">{title}</h1>
        <p className="muted">Obligatorios: nombre, categoría, código y precio</p>
      </div>
      <StatusRegion tone="success">{status || undefined}</StatusRegion>
      <AlertRegion>{alert || undefined}</AlertRegion>
      <div className="two">
        <div className="form-grid">
          <div className="form-grid__all">{text('name', 'Nombre')}</div>
          <SelectField
            label="Categoría"
            empty="Elige una"
            value={draft.categoryId}
            onChange={(categoryId) => change({ categoryId })}
            options={options.categories}
            error={problems.categoryId}
            selectRef={(element) => {
              elements.current.categoryId = element
            }}
          />
          {text('code', editing ? 'Código' : 'Código (propuesto)', { mono: true })}
          {text('price', ['Precio', per].filter(Boolean).join(' '), { mono: true, warning: warnings.some((w) => w.kind === 'price-below-cost') ? 'El precio es menor que el costo.' : '' })}
          {text('cost', ['Costo', per, '(opcional)'].filter(Boolean).join(' '), { mono: true })}
          <div className="form-grid__three">
            {unitFixed ? (
              text('unit', 'Se cuenta por', { readOnly: true, value: UNIT_OPTIONS.find(({ id }) => id === draft.unit)?.name, hint: 'Ya tiene movimientos: la unidad no se puede cambiar.' })
            ) : (
              <SelectField
                label="Se cuenta por"
                value={draft.unit}
                // El mínimo se revisa otra vez con la unidad nueva.
                onChange={(unit) => change({ unit: unit as Unit, minimum: draft.minimum })}
                options={UNIT_OPTIONS}
                error={problems.unit}
                selectRef={(element) => {
                  elements.current.unit = element
                }}
              />
            )}
            {text('minimum', 'Mínimo (opcional)', { mono: true })}
            {text('location', 'Anaquel (opcional)', { mono: true })}
          </div>
          {text('partNumber', 'Nº de parte (opcional)', { mono: true, warning: samePart?.kind === 'duplicate-part' ? `Ya lo tiene ${samePart.code} · ${samePart.name}.` : '' })}
          {text('brand', 'Marca de la pieza (opcional)')}
          {text('size', 'Medida (opcional)', { mono: true })}
          {text('notes', 'Notas (opcional)')}
        </div>
        <div className="fit">
          <FitmentsEditor
            key={round}
            api={api}
            models={options.models}
            value={{ universal: draft.universal, fitments: draft.fitments }}
            error={problems.fitments}
            onChange={change}
            onModelAdded={onModelAdded}
            handleRef={editor}
          />
          <div className="preview">
            <p className="small">
              <strong>Así se leerá en el catálogo</strong>
            </p>
            <div className="preview__row">
              <span className="mono">{draft.code.trim() || '—'}</span>
              <span>
                <span className="p__name">{draft.name.trim() || 'Sin nombre'}</span>
                <span className="p__sub small muted">{details.join(' · ') || 'Sin más datos'}</span>
              </span>
              <span className="p__price">
                <span className="mono">{price.ok ? formatCents(price.cents) : '—'}</span>
                {per && <span className="p__per small muted"> {per}</span>}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="end">
        <Button variant="quiet" shortcut="Esc" onClick={cancel}>
          Cancelar
        </Button>
        <p role="status" className="small">
          {warned ? 'Revisa los avisos. Guarda otra vez para aceptarlos.' : ''}
        </p>
        <Button variant={editing ? 'primary' : 'secondary'} shortcut="Ctrl+G" disabled={busy} onClick={() => void run(() => save(false))}>
          Guardar
        </Button>
        {!editing && (
          <Button shortcut="Ctrl+Shift+G" disabled={busy} onClick={() => void run(() => save(true))}>
            Guardar y capturar otro
          </Button>
        )}
      </div>
    </section>
  )
}
