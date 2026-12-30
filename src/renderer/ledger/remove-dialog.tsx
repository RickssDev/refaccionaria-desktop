import { useEffect, useRef, useState, type FormEvent } from 'react'
import { removalProblem } from '@shared/domain/ledger-rules'
import { formatCents } from '@shared/domain/money'
import type { Api } from '@shared/ipc/channels'
import type { LedgerEntry } from '@shared/schemas/ledger'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { Dialog } from '../components/dialog'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'
import { KIND_NAMES, shortDate } from './ledger-text'

/** Quitar un gasto o un ingreso con su motivo (010 CA3). */
export function RemoveDialog({ api, entry, today, onClose, onRemoved }: { api: Api; entry: LedgerEntry; today: string; onClose: () => void; onRemoved: () => void }) {
  const { one } = KIND_NAMES[entry.kind]
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [alert, setAlert] = useState('')
  const [id] = useState(() => crypto.randomUUID())
  const input = useRef<HTMLInputElement>(null)
  const { busy, run } = useSingleRun()
  useEffect(() => input.current?.focus(), [])

  const show = (problem: string) => {
    setError(problem)
    input.current?.focus()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = removalProblem(reason)
    if (problem) return show(problem)
    void run(async () => {
      setAlert('')
      const result = await call(api.removeEntry({ id, entryId: entry.entryId, version: entry.version, reason }))
      if (!result?.ok) return setAlert(`${failureText(result)} No se quitó.`)
      if (result.data.status === 'ok') return onRemoved()
      if (result.data.status === 'invalid') return show(result.data.fields.reason ?? '')
      setAlert(`Este ${one} ya se corrigió o se quitó. Vuelve y abre «Cuentas» otra vez para ver cómo quedó.`)
    })
  }
  return (
    <Dialog title={`¿Quitar este ${one}?`} describedBy="quitar-texto" onClose={() => !busy && onClose()}>
      <form onSubmit={submit} noValidate>
        <p id="quitar-texto">
          {entry.concept} · <span className="mono">{formatCents(entry.amountCents)}</span> · {shortDate(entry.date, today)}. Deja de contar en las cuentas y se queda en la lista como «Quitado». No se puede recuperar.
        </p>
        <AlertRegion>{alert || undefined}</AlertRegion>
        <Field
          label="Motivo"
          type="text"
          value={reason}
          onChange={(text) => {
            setReason(text)
            setError('')
          }}
          error={error}
          inputRef={input}
          readOnly={busy}
        />
        <div className="form-actions">
          <Button variant="quiet" paused={busy} onClick={onClose}>
            Volver
          </Button>
          <Button type="submit" variant="secondary" danger busy={busy}>
            Quitar {one}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
