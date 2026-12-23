import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { formatCents } from '@shared/domain/money'
import { formatChange, formatQuantity, quantityToInput, unitName, type Unit } from '@shared/domain/quantity'
import {
  checkMovement,
  countMovement,
  MOVEMENT_KINDS,
  MOVEMENT_NAMES,
  type MovementDraft,
  type MovementField,
  type MovementKind,
  type MovementProblems,
  type StockWarning
} from '@shared/domain/stock-rules'
import type { Api } from '@shared/ipc/channels'
import type { Product } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import type { LeaveGuard } from '../catalog/product-form'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { useSingleRun } from '../components/use-single-run'
import { MovementHistory } from './movement-history'

const TITLE: Record<MovementKind, string> = { entrada: 'Entrada', conteo: 'Conteo', merma: 'Merma', uso: 'Uso', otro: 'Ajuste' }
const HOW_MANY: Record<Unit, string> = { pieza: 'Cuántas', litro: 'Cuántos litros', metro: 'Cuántos metros' }
const quantityLabel = (kind: MovementKind, unit: Unit) =>
  `${HOW_MANY[unit]} ${kind === 'entrada' ? 'llegaron' : kind === 'conteo' ? 'hay en realidad' : 'salen'}`
const changeLabel = (kind: MovementKind) => (kind === 'entrada' ? 'Llegan' : kind === 'conteo' ? 'Diferencia' : 'Salen')
/** «Llanta trasera» → «llanta trasera»; unas siglas («LED…») se quedan como están. */
const inSentence = (name: string) => (/^\p{Lu}\p{Ll}/u.test(name) ? name[0]!.toLowerCase() + name.slice(1) : name)
/** Orden de lectura: el foco va al primer campo con problema. */
const ORDER: MovementField[] = ['quantity', 'cost', 'note']
const blank = (kind: MovementKind): MovementDraft => ({ kind, quantity: '', cost: '', note: '' })

function Amount({ value, unit }: { value: string; unit: string }) {
  return (
    <>
      <span className="mono">{value}</span> {unit}
    </>
  )
}

/** Captura de un movimiento (CA3–CA6, candidato c2): qué pasó, cuánto, y cómo quedará antes de guardar. */
export function MovementScreen({
  api,
  productId,
  kind,
  guard,
  onBack,
  onChanged,
  onSaved
}: {
  api: Api
  productId: string
  /** Con qué se abre: `F7` entrada, `F8` conteo. */
  kind: MovementKind
  guard: LeaveGuard
  onBack: () => void
  /** Se guardó algo que las otras pantallas deben volver a leer. */
  onChanged: () => void
  onSaved: (notice: string) => void
}) {
  const [product, setProduct] = useState<Product | null>(null)
  const [draft, setDraft] = useState(() => blank(kind))
  /** Identidad de esta captura: confirmar dos veces, o reintentar tras un fallo, no la registra otra vez (CA7). */
  const [id, setId] = useState(() => crypto.randomUUID())
  const [problems, setProblems] = useState<MovementProblems>({})
  /** Avisos y la captura exacta que los causó: guardar otra vez sin cambios los acepta. */
  const [warned, setWarned] = useState<{ draft: MovementDraft; warnings: StockWarning[] } | null>(null)
  const [alert, setAlert] = useState('')
  const elements = useRef<Partial<Record<MovementField, HTMLElement | null>>>({})
  const { busy, isRunning, run } = useSingleRun()

  const load = useCallback(async () => {
    const result = await call(api.getProduct({ productId }))
    if (!result?.ok) return setAlert(failureText(result))
    if (result.data.status === 'not-found') return setAlert('Ese producto ya no está en el catálogo.')
    setProduct(result.data.product)
  }, [api, productId])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  const loaded = product !== null
  // Al empezar cada captura, el foco va a la cantidad.
  useLayoutEffect(() => {
    if (loaded) elements.current.quantity?.focus()
  }, [loaded, id])

  const { watch } = guard
  useEffect(() => {
    watch(() => (isRunning() ? 'saving' : draft.quantity || draft.cost || draft.note ? 'changed' : 'clean'))
    return () => watch(null)
  }, [watch, isRunning, draft])

  function change(part: Partial<MovementDraft>) {
    setDraft((current) => ({ ...current, ...part }))
    // Otro motivo cambia las reglas de todos los campos.
    setProblems((current) => ('kind' in part ? {} : Object.fromEntries(Object.entries(current).filter(([field]) => !(field in part)))))
    setWarned(null)
    setAlert('')
  }
  function show(found: MovementProblems) {
    setProblems(found)
    const first = ORDER.find((field) => found[field])
    if (first) elements.current[first]?.focus()
  }

  async function save() {
    if (!product) return
    setAlert('')
    const checked = checkMovement(draft, product)
    if (!checked.ok) return show(checked.fields)
    const { kind, quantity, cost, note } = draft
    const movement = kind === 'entrada' ? { kind, quantity, cost, note } : { kind, quantity, note }
    const result = await call(api.saveMovement({ id, productId, accepted: warned?.draft === draft, movement }))
    if (!result?.ok) return setAlert(failureText(result))
    const data = result.data
    if (data.status === 'invalid') return show(data.fields)
    if (data.status === 'inactive') return setAlert('Este producto está inactivo. Reactívalo para registrar movimientos.')
    if (data.status === 'confirm') {
      setProblems({})
      setWarned({ draft, warnings: data.warnings })
      return elements.current[data.warnings.includes('not-counted') ? 'quantity' : 'cost']?.focus()
    }
    onChanged()
    if (data.status === 'already-saved') {
      // Se enseña lo que sí quedó y se empieza de cero: registrar otro exige escribirlo (A16).
      await load()
      setProblems({})
      setDraft(blank(kind))
      setId(crypto.randomUUID())
      return setAlert('Ese movimiento ya se había guardado con otros datos. Revísalo en Movimientos; si está mal, registra un ajuste.')
    }
    const left = data.stockMilli === 0 ? 'Quedó agotada.' : `Hay ${formatQuantity(data.stockMilli, product.unit)}.`
    onSaved(`${kind === 'entrada' ? 'Entrada guardada' : 'Ajuste guardado'}: ${product.name}. ${left}`)
  }

  const back = () => guard.leave(onBack)
  useShortcuts({ Escape: back, 'Ctrl+G': () => void run(save) })

  if (!product)
    return (
      <section className="nota nota--wide" aria-labelledby="movimiento-titulo" aria-busy={!alert || undefined}>
        <div className="nota__head">
          <h1 id="movimiento-titulo">{MOVEMENT_NAMES[kind]}</h1>
        </div>
        <AlertRegion>{alert || undefined}</AlertRegion>
        <div className="end">
          <Button variant="quiet" shortcut="Esc" onClick={back}>
            Volver
          </Button>
        </div>
      </section>
    )

  const { unit } = product
  const result = countMovement(draft, product)
  const warnings = warned?.warnings ?? []
  const text = (field: MovementField, label: string, more: { mono?: boolean; warning?: string } = {}) => (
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
  const facts: [string, string | null][] = [
    ['', product.code],
    ['', product.size],
    ['anaquel ', product.location],
    ['mínimo ', product.minMilli === null ? null : quantityToInput(product.minMilli)]
  ]
  const line = (name: string, value: ReactNode, live?: boolean) => (
    <div aria-live={live ? 'polite' : undefined} aria-atomic={live || undefined}>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  )

  return (
    <section className="nota nota--wide" aria-labelledby="movimiento-titulo">
      <div className="nota__head">
        <div>
          <h1 id="movimiento-titulo" className="ficha__name">
            {TITLE[draft.kind]} de {inSentence(product.name)}
          </h1>
          <p className="mv__facts muted">
            {facts.map(
              ([name, value]) =>
                value && (
                  <span key={name + value}>
                    {name}
                    <span className="mono">{value}</span>
                  </span>
                )
            )}
          </p>
        </div>
      </div>
      <AlertRegion>{alert || undefined}</AlertRegion>
      <div className="two two--capture">
        <div className="capture">
          <fieldset className="kinds">
            <legend>Qué pasó</legend>
            {MOVEMENT_KINDS.map((k) => (
              <label key={k}>
                <input type="radio" name="que-paso" checked={draft.kind === k} onChange={() => change({ kind: k })} />
                {MOVEMENT_NAMES[k]}
              </label>
            ))}
          </fieldset>
          <div className="capture__pair">
            <div className="capture__quantity">
              {text('quantity', quantityLabel(draft.kind, unit), {
                mono: true,
                warning:
                  warnings.includes('not-counted') && result
                    ? `Esta pieza no se ha contado: quedará en ${formatQuantity(result.afterMilli, unit)}. Si ya había más, haz primero un conteo.`
                    : ''
              })}
            </div>
            {draft.kind === 'entrada' &&
              text('cost', `Costo por ${unit} (opcional)`, {
                mono: true,
                warning: warnings.includes('cost-above-price') ? `El costo es mayor que el precio (${formatCents(product.priceCents)}).` : ''
              })}
          </div>
          {text('note', draft.kind === 'otro' ? 'Nota: qué pasó' : 'Nota (opcional)')}
          <dl className="sum">
            {line('Hay', product.stockMilli === null ? 'Sin contar' : <Amount value={quantityToInput(product.stockMilli)} unit={unitName(product.stockMilli, unit)} />)}
            {line(changeLabel(draft.kind), result ? <Amount value={formatChange(result.changeMilli)} unit={unitName(result.changeMilli, unit)} /> : '—')}
            {line('Quedarán', result ? <Amount value={quantityToInput(result.afterMilli)} unit={unitName(result.afterMilli, unit)} /> : '—', true)}
          </dl>
        </div>
        <MovementHistory key={id} api={api} productId={productId} />
      </div>
      <div className="end">
        <Button variant="quiet" shortcut="Esc" onClick={back}>
          Volver
        </Button>
        <p role="status" className="small">
          {warned ? 'Revisa los avisos. Guarda otra vez para aceptarlos.' : ''}
        </p>
        <Button shortcut="Ctrl+G" disabled={busy} onClick={() => void run(save)}>
          {draft.kind === 'entrada' ? 'Guardar entrada' : 'Guardar ajuste'}
        </Button>
      </div>
    </section>
  )
}
