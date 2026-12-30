import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { CATEGORIES, checkEntry, ENTRY_METHOD_NAMES, ENTRY_METHODS, type EntryDraft, type EntryField, type EntryKind, type EntryProblems } from '@shared/domain/ledger-rules'
import { centsToInput } from '@shared/domain/money'
import { dateOf } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { LedgerEntry } from '@shared/schemas/ledger'
import { call, failureText } from '../app/ipc'
import type { LeaveGuard } from '../catalog/product-form'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { SelectField } from '../components/select-field'
import { useSingleRun } from '../components/use-single-run'
import { KIND_NAMES } from './ledger-text'

/** En el orden en que se ven: el foco va al primero con problema. */
const FIELDS: readonly EntryField[] = ['amount', 'date', 'category', 'concept', 'method']
const sameDraft = (a: EntryDraft, b: EntryDraft) => FIELDS.every((field) => a[field] === b[field])

/** Anotar o corregir un gasto o un ingreso (010 CA1, CA3, CA9, CA13). */
export function EntryForm({
  api,
  kind,
  entry,
  guard,
  onBack,
  onSaved
}: {
  api: Api
  kind: EntryKind
  /** El que se corrige; sin él, se anota uno nuevo. */
  entry?: LedgerEntry
  guard: LeaveGuard
  onBack: () => void
  onSaved: (entryId: string, date: string) => void
}) {
  const income = kind === 'ingreso'
  const { one } = KIND_NAMES[kind]
  const [initial] = useState<EntryDraft>(() =>
    entry
      ? { kind, category: entry.category, date: entry.date, concept: entry.concept, amount: centsToInput(entry.amountCents), method: entry.method }
      : { kind, category: '', date: dateOf(Date.now()), concept: '', amount: '', method: '' }
  )
  const [draft, setDraft] = useState(initial)
  const [fields, setFields] = useState<EntryProblems>({})
  const [alert, setAlert] = useState('')
  /** Identidad de esta captura: dos clics, o reintentar tras un fallo, no la guardan dos veces (CA1). */
  const [id] = useState(() => crypto.randomUUID())
  const amount = useRef<HTMLInputElement>(null)
  const date = useRef<HTMLInputElement>(null)
  const category = useRef<HTMLSelectElement>(null)
  const concept = useRef<HTMLInputElement>(null)
  const method = useRef<HTMLInputElement>(null)
  const methodError = useId()
  const { busy, isRunning, run } = useSingleRun()

  useEffect(() => amount.current?.focus(), [])
  const changed = !sameDraft(draft, initial)
  const { watch } = guard
  useEffect(() => {
    watch(() => (isRunning() ? 'saving' : changed ? 'changed' : 'clean'))
    return () => watch(null)
  }, [watch, isRunning, changed])

  const edit = (field: EntryField) => (value: string) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setFields((current) => ({ ...current, [field]: undefined }))
  }
  const show = (found: EntryProblems) => {
    setFields(found)
    const first = FIELDS.find((field) => found[field])
    if (first) ({ amount, date, category, concept, method })[first].current?.focus()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const checked = checkEntry(draft, dateOf(Date.now()))
    if (!checked.ok) return show(checked.fields)
    void run(async () => {
      setAlert('')
      setFields({})
      const result = await call(api.saveEntry({ id, entry: draft, ...(entry ? { replaces: { entryId: entry.entryId, version: entry.version } } : {}) }))
      if (!result?.ok) return setAlert(`${failureText(result)} Lo que escribiste sigue aquí.`)
      switch (result.data.status) {
        case 'ok':
          return onSaved(entry?.entryId ?? id, draft.date)
        case 'invalid':
          return show(result.data.fields)
        case 'changed':
          return setAlert(`Este ${one} ya se corrigió o se quitó. Vuelve a «Cuentas» para ver cómo quedó.`)
        case 'already-saved':
          return setAlert('Esto ya se había guardado con otros datos. Vuelve a «Cuentas» y corrígelo ahí.')
      }
    })
  }

  return (
    <form className="pay acc-form" aria-labelledby="apunte-titulo" onSubmit={submit} noValidate>
      <h1 id="apunte-titulo">
        {entry ? 'Corregir' : 'Anotar'} {one}
      </h1>
      <AlertRegion>{alert || undefined}</AlertRegion>
      <div className="pay__pair">
        <Field label="Importe" type="text" mono decimal value={draft.amount} onChange={edit('amount')} error={fields.amount} inputRef={amount} readOnly={busy} />
        <Field label="Fecha" type="date" value={draft.date} onChange={edit('date')} error={fields.date} inputRef={date} readOnly={busy} />
      </div>
      <div className="capture__pair">
        <SelectField label="Tipo" value={draft.category} onChange={edit('category')} options={CATEGORIES[kind]} empty={entry ? undefined : 'Elige un tipo'} error={fields.category} selectRef={category} />
        <Field label="Concepto" type="text" value={draft.concept} onChange={edit('concept')} error={fields.concept} inputRef={concept} readOnly={busy} />
      </div>
      <fieldset className="pay__how" aria-describedby={methodError}>
        <legend>{income ? '¿Cómo se cobró?' : '¿Cómo se pagó?'}</legend>
        {ENTRY_METHODS.map((option, i) => (
          <label key={option}>
            <input ref={i === 0 ? method : undefined} type="radio" name="forma" checked={draft.method === option} onChange={() => edit('method')(option)} />
            {ENTRY_METHOD_NAMES[option]}
          </label>
        ))}
        <p id={methodError} className="field__error" role="alert">
          {fields.method ?? ''}
        </p>
      </fieldset>
      <p className="small muted">
        {income ? 'Lo que cobras en el mostrador no va aquí: ya cuenta como venta.' : 'Las piezas que compras para vender no van aquí: su costo se descuenta cuando se venden.'}
      </p>
      <div className="pay__do">
        <Button variant="quiet" paused={busy} onClick={() => guard.leave(onBack)}>
          Volver
        </Button>
        <Button type="submit" busy={busy}>
          {entry ? 'Guardar cambios' : `Guardar ${one}`}
        </Button>
      </div>
    </form>
  )
}
