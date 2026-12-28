// Proceso hijo de restore-crash.test.ts: ejecuta el mismo publish.ts de la app sobre una base de
// prueba, y el test lo corta a la mitad. Node 24 quita los tipos sin compilar nada.
import { DatabaseSync } from 'node:sqlite'
import { publishDatabase } from '../../src/main/backups/publish.ts'

const [prepared, live] = process.argv.slice(2)
// La app tiene su conexión abierta mientras se publica.
const db = new DatabaseSync(live)
db.exec('PRAGMA journal_mode = WAL')
db.prepare('SELECT COUNT(*) FROM t').get()
process.stdout.write('listo\n')
await publishDatabase(prepared, live)
process.stdout.write('publicado\n')
setInterval(() => undefined, 1000)
