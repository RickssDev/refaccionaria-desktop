import { categoryName, ENTRY_METHOD_NAMES } from '@shared/domain/ledger-rules'
import { formatCents, formatSigned } from '@shared/domain/money'
import type { LedgerEntry } from '@shared/schemas/ledger'
import { Button } from '../components/button'
import { KIND_NAMES, shortDate } from './ledger-text'

/** Un gasto o un ingreso (010 CA2, CA3). Lo quitado se ve tachado y dice quién y por qué. */
export function EntryRow({ id, entry, today, open, onOpen, onCorrect, onRemove }: { id: string; entry: LedgerEntry; today: string; open: boolean; onOpen: () => void; onCorrect: () => void; onRemove: () => void }) {
  const { removed } = entry
  const income = entry.kind === 'ingreso'
  const off = removed ? 'l__off' : undefined
  return (
    <li className={open ? 'p p--open' : 'p'}>
      <div className="p__line">
        <input
          type="radio"
          name="apunte"
          id={id}
          className="p__radio"
          aria-label={`${KIND_NAMES[entry.kind].title}: ${entry.concept}, ${formatCents(entry.amountCents)}${removed ? ', quitado' : ''}`}
          aria-describedby={`${id}-datos`}
          checked={open}
          onChange={onOpen}
          onFocus={onOpen}
        />
        <div className="s__data l__data" id={`${id}-datos`}>
          <span className="mono small">{shortDate(entry.date, today)}</span>
          <span>
            <strong className={off}>{entry.concept}</strong>
            <span className="l__sub">
              {categoryName(entry.kind, entry.category)}
              {income && ' · ingreso'}
            </span>
          </span>
          <span>{removed ? <span className="tag tag--off">Quitado</span> : ENTRY_METHOD_NAMES[entry.method]}</span>
          <span className={removed ? 'mono l__off' : 'mono'}>{formatSigned(income ? entry.amountCents : -entry.amountCents)}</span>
        </div>
      </div>
      {open && (
        <div className="sale">
          {removed ? (
            <p className="small muted">
              Lo quitó {removed.actorName}: «{removed.reason}».
            </p>
          ) : (
            <div className="sale__do">
              <Button variant="row" onClick={onCorrect}>
                Corregir
              </Button>
              <Button variant="row" danger onClick={onRemove}>
                Quitar
              </Button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}
