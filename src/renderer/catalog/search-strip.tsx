import { useImperativeHandle, useRef, type Ref } from 'react'
import type { VehicleOption } from '@shared/domain/fitment'
import type { CatalogOptions } from '@shared/schemas/catalog'
import { Field } from '../components/field'
import { SelectField } from '../components/select-field'
import { VehicleField } from './vehicle-field'

export interface SearchStripFocus {
  search: () => void
  vehicle: () => void
  category: () => void
}

/** Franja de búsqueda (system.md): buscador, moto y categoría, cada uno con su tecla. */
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
  focusRef: Ref<SearchStripFocus>
}) {
  const searchRef = useRef<HTMLInputElement>(null)
  const vehicleRef = useRef<HTMLInputElement>(null)
  const categoryRef = useRef<HTMLSelectElement>(null)
  const focusSearch = () => {
    searchRef.current?.focus()
    searchRef.current?.select()
  }
  useImperativeHandle(focusRef, () => ({ search: focusSearch, vehicle: () => vehicleRef.current?.focus(), category: () => categoryRef.current?.focus() }), [])

  return (
    <form
      className="strip"
      role="search"
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.target !== searchRef.current || event.nativeEvent.isComposing || !['ArrowDown', 'Enter'].includes(event.key)) return
        event.preventDefault()
        onEnterList()
      }}
    >
      <Field label="Buscar por código, nº de parte, medida o nombre" type="search" shortcut="F2" value={text} onChange={onText} error={error} inputRef={searchRef} />
      <VehicleField
        label="Moto o cuatrimoto"
        shortcut="F3"
        withYear
        models={options.models}
        value={vehicle?.label ?? ''}
        inputRef={vehicleRef}
        onPick={(option) => {
          onVehicle(option)
          focusSearch()
        }}
        onClear={() => onVehicle(null)}
      />
      <SelectField label="Categoría" shortcut="F4" empty="Todas" value={categoryId} onChange={onCategory} options={options.categories} selectRef={categoryRef} />
    </form>
  )
}
