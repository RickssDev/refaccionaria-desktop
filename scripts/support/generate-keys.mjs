// Herramienta de soporte (no se empaqueta): genera el par Ed25519 del restablecimiento (ADR 0007 §5).
//
// Uso: node scripts/support/generate-keys.mjs <carpeta fuera del repositorio>
// Escribe la clave PRIVADA en <carpeta>/refaccionaria-soporte-privada.pem (respáldala: sin ella no
// hay restablecimiento) y la PÚBLICA en src/main/support/public-key.ts. Nunca escribe la privada
// dentro del repositorio.
import { execFileSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const target = process.argv[2]
if (!target) {
  console.error('Uso: node scripts/support/generate-keys.mjs <carpeta fuera del repositorio>')
  process.exit(2)
}

mkdirSync(target, { recursive: true })
const outDir = realpathSync(resolve(target))
const inside = (root) => {
  const rel = relative(realpathSync(root), outDir)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}
let gitRoot = repo
try {
  gitRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: repo, encoding: 'utf8' }).trim()
} catch {
  // sin git: basta con la carpeta del proyecto
}
if (inside(repo) || inside(gitRoot)) {
  console.error('La clave privada no puede quedar dentro del repositorio. Elige una carpeta fuera de él.')
  process.exit(1)
}

const privateFile = join(outDir, 'refaccionaria-soporte-privada.pem')
if (existsSync(privateFile)) {
  console.error(`Ya existe ${privateFile}. No se sobrescribe: muévela o bórrala a propósito.`)
  process.exit(1)
}

const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
})
writeFileSync(privateFile, privateKey, { flag: 'wx', mode: 0o600 })
writeFileSync(
  join(repo, 'src', 'main', 'support', 'public-key.ts'),
  `// Clave PÚBLICA de soporte (ADR 0007 §5), generada con scripts/support/generate-keys.mjs.
// La privada vive fuera del repositorio, en la PC de soporte.
export const SUPPORT_PUBLIC_KEY = \`${publicKey.trim()}\`
`
)
console.log(`Clave privada: ${privateFile} (respáldala fuera de esta PC).`)
console.log('Clave pública: src/main/support/public-key.ts')
