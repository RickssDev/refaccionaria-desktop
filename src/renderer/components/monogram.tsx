import { useId } from 'react'

/** Monograma provisional: la «R» sobre las franjas, el mismo dibujo que `build/icon.svg`. Decorativo: el nombre va en texto. */
export function Monogram() {
  const clip = useId()
  return (
    <svg className="monogram" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <clipPath id={clip}>
        <rect width="64" height="64" rx="12" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path className="monogram__sol-1" d="M0 0h64v16H0z" />
        <path className="monogram__sol-2" d="M0 16h64v16H0z" />
        <path className="monogram__sol-3" d="M0 32h64v16H0z" />
        <path className="monogram__sol-4" d="M0 48h64v16H0z" />
      </g>
      <path className="monogram__letter" d="M15.3 52V12H35.7Q39.7 12 42.1 12.8Q44.6 13.7 45.8 15.3Q47.1 17 47.5 19.5Q47.9 21.9 47.9 25.1Q47.9 27.7 47.6 30Q47.3 32.2 46.2 34Q45.1 35.8 43 36.8L48.7 52H36.4L31.9 38.3Q31.8 38.3 31.6 38.3H27.2V52ZM27.2 30H31.2Q32.8 30 33.7 29.8Q34.7 29.7 35.2 29.2Q35.7 28.7 35.8 27.8Q36 26.9 36 25.3Q36 23.8 35.9 22.9Q35.8 21.9 35.3 21.5Q34.9 21 33.9 20.8Q32.9 20.6 31.2 20.6H27.2Z" />
    </svg>
  )
}
