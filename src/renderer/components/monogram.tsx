/** Monograma provisional "R" en sello (docs/design/system.md → Íconos). Decorativo: el nombre va en texto. */
export function Monogram() {
  return (
    <svg className="monogram" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false">
      <g transform="rotate(-4 32 32)">
        <rect x="6" y="6" width="52" height="52" />
        <path d="M23 48V17h11a8.5 8.5 0 0 1 0 17H23M34 34l10 14" />
      </g>
    </svg>
  )
}
