import { useImperativeHandle, useRef, type Ref } from 'react'
import type { VehicleOption } from '@shared/domain/fitment'
import type { CatalogOptions } from '@shared/schemas/catalog'
import { Field } from '../components/field'
import { SelectField } from '../components/select-field'
import { VehicleField } from './vehicle-field'

export interface SearchStripFocus {
  search: () => void
}

/** Franja de búsqueda (system.md): buscador, moto y categoría. */
export function SearchStrip({
  text,
  error,
  vehicle,
  categoryId,
  options,
  onText,
  onVehicle,
  onCategory,
  onEnterList,
  onFocus,
  focusRef
}: {
  text: string
  error?: string
  vehicle: VehicleOption | null
  categoryId: string
  options: CatalogOptions
  onText: (text: string) => void
  onVehicle: (vehicle: VehicleOption | null) => void
  onCategory: (categoryId: string) => void
  /** ↓ o `Enter` en el buscador: pasar a las piezas. */
  onEnterList: () => void
  /** El foco entró a un campo de la franja. */
  onFocus: () => void
  focusRef: Ref<SearchStripFocus>
}) {
  const searchRef = useRef<HTMLInputElement>(null)
  const focusSearch = () => {
    searchRef.current?.focus()
    searchRef.current?.select()
  }
  useImperativeHandle(focusRef, () => ({ search: focusSearch }), [])

  return (
    <form
      className="strip"
      role="search"
      onFocus={onFocus}
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.target !== searchRef.current || event.nativeEvent.isComposing || !['ArrowDown', 'Enter'].includes(event.key)) return
        event.preventDefault()
        onEnterList()
      }}
    >
      <Field label="Buscar por código, nº de parte, medida o nombre" type="search" value={text} onChange={onText} error={error} inputRef={searchRef} />
      <VehicleField
        label="Moto o cuatrimoto"
        withYear
        models={options.models}
        value={vehicle?.label ?? ''}
        onPick={(option) => {
          onVehicle(option)
          focusSearch()
        }}
        onClear={() => onVehicle(null)}
      />
      <SelectField label="Categoría" empty="Todas" value={categoryId} onChange={onCategory} options={options.categories} />
    </form>
  )
}
