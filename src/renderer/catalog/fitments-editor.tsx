import { useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { LIMITS, yearsProblem, type ProductDraft } from '@shared/domain/catalog-rules'
import { maxYear, rangeText } from '@shared/domain/fitment'
import type { Api } from '@shared/ipc/channels'
import type { ModelOption } from '@shared/schemas/catalog'
import { Button } from '../components/button'
import { ConfirmDialog } from '../components/confirm-dialog'
import { Field } from '../components/field'
import { useShortcuts } from '../components/use-shortcuts'
import { ModelDialog } from './model-dialog'
import { VehicleField } from './vehicle-field'

type Compatibility = Pick<ProductDraft, 'universal' | 'fitments'>

export interface FitmentsEditorHandle {
  /** ¿Hay una moto escrita o elegida, o años escritos sin agregar? */
  pending: () => boolean
  /** Como `!pending()`, pero además lo señala junto al campo: guardar así perdería esa moto. */
  complete: () => boolean
}

/** Vacío es «sin año»; lo que no sea un número se rechaza como año fuera de rango. */
const toYear = (text: string) => (text.trim() === '' ? null : /^\d+$/.test(text.trim()) ? Number(text) : Number.NaN)

/** «Le queda a» de una captura (CA8, CA9): modelos con sus años, o universal. Todo con teclado. */
export function FitmentsEditor({
  api,
  models,
  value,
  error,
  onChange,
  onModelAdded,
  handleRef
}: {
  api: Api
  models: readonly ModelOption[]
  value: Compatibility
  error?: string
  onChange: (value: Compatibility) => void
  /** Vuelve a leer los modelos; al terminar, el nuevo ya está en `models`. */
  onModelAdded: () => Promise<void>
  handleRef?: Ref<FitmentsEditorHandle>
}) {
  const id = useId()
  /** Lo escrito en «Otro modelo» sin confirmar. */
  const [typed, setTyped] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [picked, setPicked] = useState<{ modelId: string; label: string } | null>(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [modelError, setModelError] = useState<string>()
  const [yearError, setYearError] = useState<string>()
  const [dialog, setDialog] = useState<'model' | 'universal' | null>(null)
  const modelRef = useRef<HTMLInputElement>(null)
  const fromRef = useRef<HTMLInputElement>(null)
  const listRadioRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  /** Foco pendiente para cuando se dibuje el cambio (o se cierre el diálogo, que devuelve el suyo). */
  const focus = useRef<'model' | 'from' | 'list-radio' | { row: number } | null>(null)
  useEffect(() => {
    const target = focus.current
    focus.current = null
    if (target === null) return
    if (target === 'from') fromRef.current?.focus()
    else if (target === 'list-radio') listRadioRef.current?.focus()
    else if (target === 'model') modelRef.current?.focus()
    else (listRef.current?.querySelectorAll('button')[target.row] ?? modelRef.current)?.focus()
  })
  useShortcuts({ 'Alt+M': value.universal ? undefined : () => setDialog('model') })

  // Mientras se escribe manda el texto: vacío es «sin moto», aunque hubiera una elegida.
  const hasModel = typed === null ? picked !== null : typed.trim() !== ''
  const pending = !value.universal && (hasModel || from.trim() !== '' || to.trim() !== '')
  useImperativeHandle(
    handleRef,
    () => ({
      pending: () => pending,
      complete: () => {
        if (!pending) return true
        setModelError('Falta agregarla: pulsa Enter, o borra lo escrito.')
        modelRef.current?.focus()
        return false
      }
    }),
    [pending]
  )

  const labelOf = (modelId: string) => {
    const model = models.find((m) => m.id === modelId)
    return model ? `${model.make} ${model.name}` : 'Modelo eliminado'
  }

  function add() {
    if (!picked || typed !== null) {
      setModelError('Elige un modelo de la lista.')
      return modelRef.current?.focus()
    }
    if (value.fitments.length >= LIMITS.fitments) return setModelError(`Agrega como máximo ${LIMITS.fitments} compatibilidades.`)
    const range = { yearFrom: toYear(from), yearTo: toYear(to) }
    const same = value.fitments.filter((f) => f.modelId === picked.modelId)
    const problem = yearsProblem(range, same, maxYear(new Date()))
    if (problem) return setYearError(problem)
    onChange({ universal: false, fitments: [...value.fitments, { modelId: picked.modelId, ...range }] })
    setNotice(`Agregada: ${picked.label} ${rangeText(range)}.`)
    setPicked(null)
    setFrom('')
    setTo('')
    setModelError(undefined)
    setYearError(undefined)
    focus.current = 'model'
  }
  function remove(index: number) {
    const fitments = value.fitments.filter((_, i) => i !== index)
    const removed = value.fitments[index]
    if (removed) setNotice(`Quitada: ${labelOf(removed.modelId)} ${rangeText(removed)}.`)
    focus.current = { row: Math.min(index, fitments.length - 1) }
    onChange({ universal: false, fitments })
  }
  const pick = (option: { modelId: string; label: string }) => {
    setTyped(null)
    setPicked({ modelId: option.modelId, label: option.label })
    setModelError(undefined)
    setYearError(undefined)
    focus.current = 'from'
  }

  const year = (set: (text: string) => void) => (text: string) => {
    set(text)
    setModelError(undefined)
  }

  return (
    <div className="fit">
      <p role="status" className="sr-only">
        {notice}
      </p>
      <fieldset className="field choices">
        <legend>Le queda a</legend>
        <label>
          <input ref={listRadioRef} type="radio" name="compatibilidad" checked={!value.universal} onChange={() => onChange({ universal: false, fitments: value.fitments })} />
          Modelos de la lista
        </label>
        <label>
          <input
            type="radio"
            name="compatibilidad"
            checked={value.universal}
            onChange={() => (value.fitments.length > 0 ? setDialog('universal') : onChange({ universal: true, fitments: [] }))}
          />
          Universal
        </label>
      </fieldset>
      {value.universal && <p className="muted">Sirve en cualquier moto o cuatrimoto.</p>}
      {value.fitments.length > 0 && (
        <ul ref={listRef} className="fit__list" aria-label="Modelos a los que le queda">
          {value.fitments.map((f, i) => (
            <li
              key={`${f.modelId}-${f.yearFrom}-${f.yearTo}`}
              className="fit__row"
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key !== 'Delete' || event.repeat) return
                event.preventDefault()
                remove(i)
              }}
            >
              <strong>{labelOf(f.modelId)}</strong>
              <span className={f.yearFrom === null ? 'small' : 'mono'}>{rangeText(f)}</span>
              <Button variant="row" shortcut="Supr" onClick={() => remove(i)}>
                Quitar
                <span className="sr-only">
                  {' '}
                  {labelOf(f.modelId)} {rangeText(f)}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {!value.universal && (
        <div>
          <div
            className="fit__add"
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return
              event.preventDefault()
              if (!event.repeat) add()
            }}
          >
            <VehicleField
              label="Otro modelo"
              models={models}
              value={picked?.label ?? ''}
              onPick={pick}
              onClear={() => setPicked(null)}
              draft={typed}
              onDraft={(text) => {
                setTyped(text)
                setModelError(undefined)
              }}
              inputRef={modelRef}
              error={modelError}
            />
            <Field label="Desde" type="text" mono numeric value={from} onChange={year(setFrom)} inputRef={fromRef} error={yearError} errorId={`${id}-years`} />
            <Field label="Hasta" type="text" mono numeric value={to} onChange={year(setTo)} error={yearError} errorId={`${id}-years`} />
            <Button variant="row" shortcut="Enter" onClick={add}>
              Agregar
            </Button>
          </div>
          <p id={`${id}-years`} className="field__error" role="alert">
            {yearError ?? ''}
          </p>
        </div>
      )}
      <p className="field__error" role="alert">
        {error ?? ''}
      </p>
      {!value.universal && (
        <p className="small muted">
          Sin años, le queda a todos. ¿Falta el modelo? <kbd>Alt+M</kbd> lo agrega.
        </p>
      )}
      {dialog === 'model' && (
        <ModelDialog
          api={api}
          models={models}
          onClose={() => setDialog(null)}
          onSaved={async (saved) => {
            await onModelAdded()
            setDialog(null)
            pick(saved)
          }}
        />
      )}
      {dialog === 'universal' && (
        <ConfirmDialog
          title="¿Marcar como universal?"
          confirm="Marcar como universal"
          onConfirm={() => {
            setDialog(null)
            onChange({ universal: true, fitments: [] })
          }}
          onClose={() => {
            setDialog(null)
            focus.current = 'list-radio'
          }}
        >
          <p>{value.fitments.length === 1 ? 'Se quitará su compatibilidad.' : `Se quitarán sus ${value.fitments.length} compatibilidades.`}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
