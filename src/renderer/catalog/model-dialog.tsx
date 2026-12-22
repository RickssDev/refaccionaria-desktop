import { useEffect, useRef, useState, type FormEvent } from 'react'
import { makeChange, modelProblems, type ModelProblems } from '@shared/domain/catalog-rules'
import type { Api } from '@shared/ipc/channels'
import type { ModelOption, VehicleKind } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { Dialog } from '../components/dialog'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'

/** Qué pasará con la marca al guardar, dicho antes de hacerlo (CA9). */
function makeText(models: readonly ModelOption[], model: ModelOption | undefined, typed: string): string {
  if (!model || typed.trim() === '') return ''
  const change = makeChange(models, model.id, typed)
  if (change.everyModel) return change.models > 1 ? `La marca cambiará en sus ${change.models} modelos.` : ''
  return change.models === 1 ? `Solo este modelo pasará a ${change.make}, que ya está registrada.` : ''
}

/** Agregar o corregir una moto o cuatrimoto (CA9), desde su lista o sin salir de una captura. */
export function ModelDialog({
  api,
  models,
  model,
  onClose,
  onSaved
}: {
  api: Api
  models: readonly ModelOption[]
  /** El que se corrige; sin él, es uno nuevo. */
  model?: ModelOption
  onClose: () => void
  onSaved: (saved: { modelId: string; label: string }) => void | Promise<void>
}) {
  const [kind, setKind] = useState<VehicleKind>(model?.kind ?? 'moto')
  const [make, setMake] = useState(model?.make ?? '')
  const [name, setName] = useState(model?.name ?? '')
  const [fields, setFields] = useState<ModelProblems>({})
  const [alert, setAlert] = useState('')
  const makeRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const { busy, run } = useSingleRun()
  useEffect(() => makeRef.current?.focus(), [])

  function show(problems: ModelProblems) {
    setFields(problems)
    setAlert('')
    ;(problems.make ? makeRef : nameRef).current?.focus()
  }
  async function save() {
    const problems = modelProblems({ make, name })
    if (problems.make || problems.name) return show(problems)
    const result = await call(api.saveModel({ ...(model ? { modelId: model.id } : {}), kind, make, name }))
    if (!result?.ok) return setAlert(failureText(result))
    if (result.data.status === 'invalid') return show(result.data.fields)
    if (result.data.status === 'duplicate') return show({ name: 'Ya está registrada: esa marca ya tiene ese modelo.' })
    await onSaved({ modelId: result.data.id, label: `${makeChange(models, model?.id, make).make} ${name.trim()}` })
  }

  return (
    <Dialog title={model ? 'Corregir moto o cuatrimoto' : 'Moto o cuatrimoto nueva'} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void run(save)
        }}
      >
        <fieldset className="field choices">
          <legend>Tipo</legend>
          {(['moto', 'cuatrimoto'] as const).map((k) => (
            <label key={k}>
              <input type="radio" name="tipo" checked={kind === k} onChange={() => setKind(k)} />
              {k === 'moto' ? 'Moto' : 'Cuatrimoto'}
            </label>
          ))}
        </fieldset>
        <Field label="Marca" type="text" value={make} onChange={setMake} error={fields.make} warning={makeText(models, model, make)} inputRef={makeRef} />
        <Field label="Modelo" type="text" value={name} onChange={setName} error={fields.name} inputRef={nameRef} />
        <AlertRegion>{alert || undefined}</AlertRegion>
        <div className="form-actions">
          <Button variant="quiet" shortcut="Esc" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" shortcut="Enter" disabled={busy}>
            Guardar
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
