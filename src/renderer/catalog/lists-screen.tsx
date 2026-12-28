import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { CatalogOptions } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { ConfirmDialog } from '../components/confirm-dialog'
import { AlertRegion, StatusRegion } from '../components/notice'
import { SelectableRow } from '../components/selectable-row'
import { useShortcuts } from '../components/use-shortcuts'
import { useSingleRun } from '../components/use-single-run'
import { CategoryDialog } from './category-dialog'
import { ModelDialog } from './model-dialog'

type Kind = 'model' | 'category'
interface Chosen {
  kind: Kind
  id: string
}

const usage = (products: number) => (products === 0 ? 'Sin productos' : products === 1 ? '1 producto' : `${products} productos`)
const inUse = (name: string, products: number) => `No se puede eliminar ${name}: ${products === 1 ? 'la usa 1 producto' : `la usan ${products} productos`}.`
const rowId = ({ kind, id }: Chosen) => `${kind === 'model' ? 'moto' : 'categoria'}-${id}`

/** Motos y categorías (CA9, CA10): las dos listas del catálogo, con las acciones en el renglón elegido. */
export function ListsScreen({
  api,
  options,
  onReload,
  onChanged,
  onBack
}: {
  api: Api
  options: CatalogOptions
  /** Vuelve a leer las listas; al terminar, `options` ya trae lo guardado. Dice si se pudo. */
  onReload: () => Promise<boolean>
  /** Cambió algo que el catálogo muestra. */
  onChanged: () => void
  onBack: () => void
}) {
  const [selected, setSelected] = useState<Chosen>()
  const [dialog, setDialog] = useState<'new-model' | 'new-category' | 'edit' | 'delete' | null>(null)
  const [status, setStatus] = useState('')
  const [alert, setAlert] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)
  /** Foco pendiente para cuando se dibuje el cambio y se cierre el diálogo, que devuelve el suyo. */
  const focus = useRef<Chosen | 'title' | null>('title')
  const { run } = useSingleRun()
  useEffect(() => {
    const target = focus.current
    focus.current = null
    if (target === null) return
    const row = target === 'title' ? null : document.getElementById(rowId(target))
    ;(row ?? titleRef.current)?.focus()
  })

  const model = selected?.kind === 'model' ? options.models.find((m) => m.id === selected.id) : undefined
  const category = selected?.kind === 'category' ? options.categories.find((c) => c.id === selected.id) : undefined
  const name = model ? `${model.make} ${model.name}` : category?.name
  const products = model?.products ?? category?.products ?? 0

  const open = (next: NonNullable<typeof dialog>) => {
    setStatus('')
    setAlert('')
    setDialog(next)
  }
  /** Tras un cambio ya guardado: si la lista no se puede releer, que no parezca que falló el cambio. */
  const reload = async () => setAlert((await onReload()) ? '' : 'El cambio se guardó, pero no se pudo actualizar la lista. Vuelve a abrir esta pantalla.')
  async function saved(chosen: Chosen, text: string) {
    onChanged()
    await reload()
    setDialog(null)
    setSelected(chosen)
    setStatus(`Guardado: ${text}`)
    focus.current = chosen
  }

  async function remove() {
    if (!selected || name === undefined) return
    const { kind, id } = selected
    const list: { id: string }[] = kind === 'model' ? options.models : options.categories
    const index = list.findIndex((item) => item.id === id)
    const neighbor = list[index + 1] ?? list[index - 1]
    setStatus('')
    setAlert('')
    const result = await call(kind === 'model' ? api.deleteModel({ modelId: id }) : api.deleteCategory({ categoryId: id }))
    setDialog(null)
    if (!result?.ok) return setAlert(failureText(result))
    if (result.data.status === 'in-use') {
      setAlert(inUse(name, result.data.products))
      await onReload()
      return
    }
    onChanged()
    await reload()
    const next: Chosen | undefined = neighbor && { kind, id: neighbor.id }
    setSelected(next)
    setStatus(`Se eliminó ${name}.`)
    focus.current = next ?? 'title'
  }
  // En uso no hay nada que confirmar: el main lo rechaza, lo anota en la bitácora y dice cuántos la usan.
  const askRemove = () => (products > 0 ? void run(remove) : open('delete'))

  useShortcuts({
    Escape: onBack,
    'Ctrl+N': () => open('new-model'),
    'Ctrl+Shift+N': () => open('new-category'),
    'Alt+E': name === undefined ? undefined : () => open('edit'),
    Delete: name === undefined ? undefined : askRemove
  })

  const row = (chosen: Chosen, label: string, meta: string): ReactNode => (
    <SelectableRow
      key={chosen.id}
      id={rowId(chosen)}
      group={chosen.kind}
      // Hay dos listas: el renglón enfocado es siempre el elegido, para que Editar y Supr no actúen sobre el de la otra.
      onFocus={() => setSelected(chosen)}
      name={label}
      meta={meta}
      checked={selected?.kind === chosen.kind && selected.id === chosen.id}
      onSelect={() => {
        setSelected(chosen)
        setStatus('')
        setAlert('')
      }}
    >
      <div className="row-actions">
        <Button variant="row" shortcut="Alt+E" onClick={() => open('edit')}>
          Editar
        </Button>
        <Button variant="row" danger shortcut="Supr" onClick={askRemove}>
          Eliminar
        </Button>
      </div>
    </SelectableRow>
  )

  return (
    <section className="nota nota--wide" aria-labelledby="listas-titulo">
      <div className="nota__head">
        <h1 id="listas-titulo" ref={titleRef} tabIndex={-1}>
          Motos y categorías
        </h1>
        <p className="muted">
          <kbd>↑</kbd> <kbd>↓</kbd> elegir
        </p>
      </div>
      <StatusRegion tone="success">{status || undefined}</StatusRegion>
      <AlertRegion>{alert || undefined}</AlertRegion>
      <div className="two">
        <div className="lists__column">
          <Button variant="secondary" shortcut="Ctrl+N" onClick={() => open('new-model')}>
            Agregar moto
          </Button>
          <fieldset className="choices-group">
            <legend className="two__title">Motos y cuatrimotos</legend>
            <ul className="r-list">
              {options.models.map((m) => row({ kind: 'model', id: m.id }, `${m.make} ${m.name}`, `${m.kind === 'moto' ? 'Moto' : 'Cuatrimoto'} · ${usage(m.products)}`))}
            </ul>
            {options.models.length === 0 && <p className="muted lists__empty">Aún no hay motos registradas</p>}
          </fieldset>
        </div>
        <div className="lists__column">
          <Button variant="secondary" shortcut="Ctrl+Shift+N" onClick={() => open('new-category')}>
            Agregar categoría
          </Button>
          <fieldset className="choices-group">
            <legend className="two__title">Categorías</legend>
            <ul className="r-list">{options.categories.map((c) => row({ kind: 'category', id: c.id }, c.name, usage(c.products)))}</ul>
            {options.categories.length === 0 && <p className="muted lists__empty">Aún no hay categorías</p>}
          </fieldset>
        </div>
      </div>
      <div className="end">
        <Button variant="quiet" shortcut="Esc" onClick={onBack}>
          Volver
        </Button>
      </div>
      {(dialog === 'new-model' || (dialog === 'edit' && model)) && (
        <ModelDialog
          api={api}
          models={options.models}
          model={dialog === 'edit' ? model : undefined}
          onClose={() => setDialog(null)}
          onSaved={({ modelId, label }) => saved({ kind: 'model', id: modelId }, label)}
        />
      )}
      {(dialog === 'new-category' || (dialog === 'edit' && category)) && (
        <CategoryDialog
          api={api}
          category={dialog === 'edit' ? category : undefined}
          onClose={() => setDialog(null)}
          onSaved={(result) => saved({ kind: 'category', id: result.id }, result.name)}
        />
      )}
      {dialog === 'delete' && name !== undefined && (
        <ConfirmDialog title={`¿Eliminar ${name}?`} confirm="Eliminar" danger onConfirm={() => void run(remove)} onClose={() => setDialog(null)}>
          <p>Ningún producto la usa. Si la necesitas después, puedes agregarla otra vez.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
