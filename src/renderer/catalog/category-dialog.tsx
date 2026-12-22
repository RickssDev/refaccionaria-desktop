import { useEffect, useRef, useState, type FormEvent } from 'react'
import { categoryProblem } from '@shared/domain/catalog-rules'
import type { Api } from '@shared/ipc/channels'
import type { CategoryOption } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { Dialog } from '../components/dialog'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'

/** Agregar o renombrar una categoría (CA10). */
export function CategoryDialog({
  api,
  category,
  onClose,
  onSaved
}: {
  api: Api
  /** La que se renombra; sin ella, es una nueva. */
  category?: CategoryOption
  onClose: () => void
  onSaved: (saved: { id: string; name: string }) => Promise<void>
}) {
  const [name, setName] = useState(category?.name ?? '')
  const [error, setError] = useState<string>()
  const [alert, setAlert] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const { busy, run } = useSingleRun()
  useEffect(() => nameRef.current?.focus(), [])

  function show(problem: string | undefined) {
    setError(problem)
    setAlert('')
    nameRef.current?.focus()
  }
  async function save() {
    const problem = categoryProblem(name)
    if (problem) return show(problem)
    const result = await call(api.saveCategory({ ...(category ? { categoryId: category.id } : {}), name }))
    if (!result?.ok) return setAlert(failureText(result))
    if (result.data.status === 'invalid') return show(result.data.fields.name)
    if (result.data.status === 'duplicate') return show('Ya existe esa categoría.')
    await onSaved({ id: result.data.id, name: name.trim() })
  }

  return (
    <Dialog title={category ? 'Renombrar categoría' : 'Categoría nueva'} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void run(save)
        }}
      >
        <Field label="Nombre" type="text" value={name} onChange={setName} error={error} inputRef={nameRef} />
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
