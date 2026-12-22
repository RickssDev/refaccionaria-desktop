import type { ReactNode } from 'react'

/**
 * Renglón elegible (system.md): un radio de un `fieldset` con el nombre en negrita y los
 * metadatos debajo; el elegido lleva el filete y se abre en su sitio con `children`. ↑ ↓ los da
 * el grupo de radios nativo.
 */
export function SelectableRow({
  id,
  group,
  name,
  meta,
  metaId,
  checked,
  disabled,
  off,
  onFocus,
  onSelect,
  children
}: {
  id: string
  group: string
  name: ReactNode
  meta: ReactNode
  metaId?: string
  checked: boolean
  disabled?: boolean
  off?: boolean
  onFocus?: () => void
  onSelect: () => void
  children?: ReactNode
}) {
  const classes = ['r', checked && !disabled ? 'r--open' : '', disabled ? 'r--locked' : '', off ? 'r--off' : ''].filter(Boolean).join(' ')
  const describedBy = metaId ?? `${id}-meta`
  return (
    <li className={classes}>
      <div className="r__line">
        <input type="radio" name={group} id={id} checked={checked} disabled={disabled} aria-describedby={describedBy} onChange={onSelect} onFocus={onFocus} />
        <label htmlFor={id}>
          <span className="r__name">{name}</span>
          <span className="r__sub" id={describedBy}>
            {meta}
          </span>
        </label>
      </div>
      {checked && !disabled && children && <div className="r__body">{children}</div>}
    </li>
  )
}
