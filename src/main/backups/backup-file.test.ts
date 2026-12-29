import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, openSync, closeSync, ftruncateSync, readdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupFileName, createCopy } from '../db/backup'
import { bundledMigrations } from '../db/migrator'
import { cleanPrepared, prepareBackup, PREPARED_FILE } from './backup-file'

const fixture = (n: number) => resolve(import.meta.dirname, `../../../test/fixtures/schema-${n}.sqlite`)
let dir: string
let dataDir: string
let current: DatabaseSync
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-archivo-'))
  dataDir = join(dir, 'data')
  mkdirSync(dataDir)
  copyFileSync(fixture(4), join(dir, 'actual.sqlite'))
  current = new DatabaseSync(join(dir, 'actual.sqlite'))
})
afterEach(() => {
  current.close()
  rmSync(dir, { recursive: true, force: true })
})

const prepare = (source: string, over: Partial<Parameters<typeof prepareBackup>[0]> = {}) =>
  prepareBackup({ source, dataDir, db: current, migrations: bundledMigrations(), freeBytes: () => 1e12, ...over })
const copyOf = (n: number, name = 'respaldo.sqlite', change?: (db: DatabaseSync) => void) => {
  const file = join(dir, name)
  copyFileSync(fixture(n), file)
  if (change) {
    const db = new DatabaseSync(file, { enableForeignKeyConstraints: false })
    change(db)
    db.close()
  }
  return file
}
const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
const rejects = async (source: string, reason: string, over?: Parameters<typeof prepare>[1]) => {
  const before = readFileSync(source).length < 1e8 ? hash(source) : null
  expect(await prepare(source, over)).toMatchObject({ status: 'rejected', reason })
  if (before) expect(hash(source)).toBe(before)
  expect(readdirSync(dataDir)).toEqual([])
}

describe('preparar un respaldo (005 CA7, CA9)', () => {
  it.each([
    [2, 0, 2],
    [3, 3, 2],
    [4, 3, 2]
  ])('esquema %i: lo migra aparte y dice qué trae, sin tocar el original', async (schema, products, users) => {
    const source = copyOf(schema)
    const before = hash(source)
    const result = await prepare(source)
    expect(result).toMatchObject({ status: 'ready', brings: { products, users, sales: 0 } })
    expect(hash(source)).toBe(before)
    expect(readdirSync(dataDir)).toEqual([PREPARED_FILE])
    const db = new DatabaseSync(join(dataDir, PREPARED_FILE), { readOnly: true })
    expect(db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get()).toEqual({ v: 5 })
    db.close()
    cleanPrepared(dataDir)
    expect(readdirSync(dataDir)).toEqual([])
  })

  it('la fecha y el tipo salen de la marca, si no del nombre y si no del último evento', async () => {
    const at = new Date(2026, 11, 20, 9, 3).getTime()
    const marked = join(dir, 'x.sqlite')
    await createCopy(current, marked, { at, kind: 'usb', by: 'Rosa' })
    expect(await prepare(marked)).toMatchObject({ at, kind: 'usb', by: 'Rosa' })
    expect(await prepare(copyOf(3, backupFileName(3, new Date(at))))).toMatchObject({ at, kind: 'update' })
    expect(await prepare(copyOf(3, 'Refaccionaria 2026-12-20 090300 (2).sqlite'))).toMatchObject({ at, kind: 'usb' })
    expect(await prepare(copyOf(3, 'renombrado.sqlite'))).toMatchObject({ at: 1797955201000, kind: 'other' })
    const bad = copyOf(4, 'marca-mala.sqlite', (db) => db.exec("INSERT INTO app_meta VALUES ('backup_created_at', 'ayer'), ('backup_kind', 'raro')"))
    expect(await prepare(bad)).toMatchObject({ status: 'ready', at: 1798041601000, kind: 'other' })
  })
})

describe('archivos que se rechazan (CA5, CA12, TM4, TM6)', () => {
  it('más de 2 GB, sin copiarlo', async () => {
    const file = join(dir, 'grande.sqlite')
    const fd = openSync(file, 'w')
    ftruncateSync(fd, 2 * 1024 ** 3 + 1)
    closeSync(fd)
    expect(await prepare(file)).toMatchObject({ status: 'rejected', reason: 'too-big' })
    expect(readdirSync(dataDir)).toEqual([])
  })

  it('lo que no es un respaldo: basura, vacío y una base de otro programa', async () => {
    const junk = join(dir, 'foto.jpg')
    writeFileSync(junk, Buffer.alloc(9000, 7))
    await rejects(junk, 'not-backup')
    const empty = join(dir, 'vacio.sqlite')
    writeFileSync(empty, '')
    await rejects(empty, 'not-backup')
    const other = join(dir, 'otra.sqlite')
    const db = new DatabaseSync(other)
    db.exec('CREATE TABLE notas (x)')
    db.close()
    await rejects(other, 'not-backup')
  })

  it('un archivo que no existe o que no se puede leer', async () => {
    expect(await prepare(join(dir, 'no-esta.sqlite'))).toMatchObject({ status: 'rejected', reason: 'unreadable' })
    expect(await prepare(dir)).toMatchObject({ status: 'rejected', reason: 'unreadable' })
  })

  it('una copia a medias', async () => {
    const file = copyOf(4, 'Refaccionaria 2026-12-20 090300.sqlite.parcial')
    truncateSync(file, 60_000)
    const result = await prepare(file)
    expect(result).toMatchObject({ status: 'rejected', reason: 'damaged' })
    expect(readdirSync(dataDir)).toEqual([])
  })

  it.each<[string, string]>([
    ['un trigger quitado', 'DROP TRIGGER audit_events_no_delete'],
    ['un trigger añadido', "CREATE TRIGGER t AFTER INSERT ON audit_events BEGIN UPDATE users SET role = 'admin'; END"],
    ['una vista añadida', 'CREATE VIEW v AS SELECT 1'],
    ['una tabla de más', 'CREATE TABLE extra (x)'],
    ['un índice con expresión', 'CREATE INDEX i ON users (upper(name))'],
    ['otra huella de migración', "UPDATE schema_migrations SET checksum = 'x' WHERE version = 2"],
    ['una migración que falta', 'DELETE FROM schema_migrations WHERE version = 2'],
    ['un trigger cambiado', "DROP TRIGGER products_no_delete; CREATE TRIGGER products_no_delete BEFORE DELETE ON products BEGIN SELECT 1; END"]
  ])('la estructura no es la del programa: %s', async (_name, sql) => {
    await rejects(copyOf(4, 'alterado.sqlite', (db) => db.exec(sql)), 'altered')
  })

  /** Cambia el SQL guardado de una tabla o trigger, como haría quien edita el archivo por fuera. */
  const rewrite = (name: string, change: (sql: string) => string) =>
    copyOf(4, 'comentado.sqlite', (db) => {
      const { sql } = db.prepare('SELECT sql FROM sqlite_schema WHERE name = ?').get(name) as { sql: string }
      const changed = change(sql)
      expect(changed).not.toBe(sql)
      db.enableDefensive(false)
      db.exec('PRAGMA writable_schema = ON')
      db.prepare('UPDATE sqlite_schema SET sql = ? WHERE name = ?').run(changed, name)
      db.exec('PRAGMA writable_schema = OFF')
    })

  it.each<[string, string, (sql: string) => string]>([
    ['una protección que un comentario de la migración se traga', 'products_insert_check', (sql) => sql.replace(/(--[^\n]*)\n\s*(SELECT[^;]*?)\n\s*(WHERE[^;]*;)/, '$1 $2 $3')],
    ['una protección dentro de un comentario de bloque', 'audit_events_no_delete', (sql) => sql.replace(/(SELECT RAISE[^;]*;)/, 'SELECT 1; /* $1 */')],
    ['una columna que un comentario de la migración se traga', 'users', (sql) => sql.replace(/(--[^\n]*)\n/, '$1 ')],
    // SQLite deja de leer en el byte NUL: la tabla ya no sería STRICT, y el resto parecería un comentario.
    ['un byte NUL que corta la definición', 'app_meta', (sql) => sql.replace(/\)\s*STRICT$/, ') --\0\nSTRICT')],
    ['un relleno enorme, que tardaría en compararse', 'app_meta', (sql) => sql.replace('(', '(' + '/**/ '.repeat(20_000))],
    ['un texto con otros espacios', 'audit_events_no_delete', (sql) => sql.replace(/RAISE\(ABORT, '([^' ]+) /, "RAISE(ABORT, '$1  ")]
  ])('la estructura no es la del programa: %s (TM4)', async (_name, object, change) => {
    await rejects(rewrite(object, change), 'altered')
  })

  it('otros espacios o comentarios, sin cambiar lo que hace, siguen siendo la misma estructura', async () => {
    const same = rewrite('audit_events_no_delete', (sql) => sql.replace('BEGIN SELECT', 'BEGIN\n\n   -- nota\n SELECT'))
    expect(await prepare(same)).toMatchObject({ status: 'ready' })
  })

  it.each([
    ['un detalle que no es JSON', '{roto', 1798041600000],
    ['un detalle que no es un objeto', '[1]', 1798041600000],
    ['una fecha imposible', null, 9000000000000000]
  ])('un evento ilegible dejaría la Bitácora sin abrir: %s (TM8)', async (_name, detail, at) => {
    const insert = "INSERT INTO audit_events (id, occurred_at, actor_name, action, result, detail) VALUES ('019b4000-0000-7000-8000-0000000000ee', ?, 'X', 'user.created', 'ok', ?)"
    const bad = copyOf(4, 'evento.sqlite', (db) => void db.prepare(insert).run(at, detail))
    await rejects(bad, 'altered')
  })

  it('un evento con un identificador de otro formato cortaría «Cargar más» (TM8)', async () => {
    await rejects(copyOf(4, 'id.sqlite', (db) => db.exec("INSERT INTO audit_events (id, occurred_at, actor_name, action, result) VALUES ('otro', 1798041600000, 'X', 'user.created', 'ok')")), 'altered')
  })

  it('con la copia anterior ocupada por Windows se rechaza con su motivo, sin fallar', async () => {
    const source = copyOf(4)
    expect(await prepare(source)).toMatchObject({ status: 'ready' })
    const inUse = new DatabaseSync(join(dataDir, PREPARED_FILE), { readOnly: true })
    inUse.prepare('SELECT 1 FROM users').get()
    expect(await prepare(source)).toEqual({ status: 'rejected', reason: 'unreadable' })
    inUse.close()
    expect(await prepare(source)).toMatchObject({ status: 'ready' })
  })

  it('una tabla con CHECK costoso o schema_migrations como vista se rechazan sin evaluarlos', async () => {
    const view = copyOf(4, 'vista.sqlite', (db) => {
      db.exec(`ALTER TABLE schema_migrations RENAME TO m; CREATE VIEW schema_migrations AS SELECT version, checksum FROM m
        WHERE (WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 100000000) SELECT COUNT(*) FROM c) > 0`)
    })
    const check = copyOf(4, 'check.sqlite', (db) => {
      db.exec("CREATE TABLE lenta (x TEXT CHECK (x NOT LIKE '%a%a%a%a%a%a%a%a%a%b')) STRICT")
      db.prepare('INSERT INTO lenta VALUES (?)').run('a'.repeat(400))
    })
    const start = performance.now()
    await rejects(view, 'altered')
    await rejects(check, 'altered')
    expect(performance.now() - start).toBeLessThan(2000)
  })

  it('una versión más nueva y uno sin administrador activo, también el de la 0.1.0', async () => {
    await rejects(copyOf(4, 'nuevo.sqlite', (db) => db.exec("INSERT INTO schema_migrations VALUES (99, 'futura', 'x', 'x')")), 'newer')
    await rejects(copyOf(4, 'sin-admin.sqlite', (db) => db.exec("UPDATE users SET active = 0 WHERE role = 'admin'")), 'no-admin')
    await rejects(copyOf(1), 'no-admin')
  })

  it('datos dañados: una referencia que no existe', async () => {
    await rejects(copyOf(4, 'referencia.sqlite', (db) => db.exec("UPDATE products SET category_id = 'no-existe' WHERE code = '0003'")), 'damaged')
  })

  it('un evento con el identificador de uno actual y otro contenido', async () => {
    const forge = copyOf(4, 'falso.sqlite', (db) => {
      const trigger = (db.prepare("SELECT sql FROM sqlite_schema WHERE name = 'audit_events_no_update'").get() as { sql: string }).sql
      db.exec('DROP TRIGGER audit_events_no_update')
      db.exec("UPDATE audit_events SET actor_name = 'Otra persona' WHERE rowid = 1")
      db.exec(trigger)
    })
    await rejects(forge, 'altered')
  })

  it('un trigger del archivo no llega a ejecutarse', async () => {
    const file = copyOf(2, 'trampa.sqlite', (db) => db.exec('CREATE TRIGGER t AFTER INSERT ON schema_migrations BEGIN DELETE FROM users; END'))
    await rejects(file, 'altered')
    expect(current.prepare('SELECT COUNT(*) AS n FROM users').get()).toEqual({ n: 2 })
  })

  it('sin espacio para los dos archivos, antes de copiar', async () => {
    const source = copyOf(4)
    const size = readFileSync(source).length
    const base = Number((current.prepare('PRAGMA page_count').get() as { page_count: number }).page_count) * 4096
    await rejects(source, 'no-space', { freeBytes: () => 2.2 * size + 3.3 * base - 4096 })
    expect(await prepare(source, { freeBytes: () => 2.2 * size + 3.3 * base + 4096 })).toMatchObject({ status: 'ready' })
  })
})
