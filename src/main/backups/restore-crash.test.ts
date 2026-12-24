import { spawn } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const child = resolve(import.meta.dirname, '../../../test/fixtures/publish-child.mjs')
const ROWS = 60_000
let dir: string

function make(file: string, mark: string) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA synchronous = OFF; CREATE TABLE t (id INTEGER PRIMARY KEY, mark TEXT NOT NULL, fill TEXT NOT NULL) STRICT')
  db.prepare("WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < ?) INSERT INTO t SELECT x, ?, hex(randomblob(150)) FROM c").run(ROWS, mark)
  db.close()
}
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-corte-'))
  make(join(dir, 'anterior.sqlite'), 'anterior')
  make(join(dir, 'nueva.sqlite'), 'nueva')
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

type Cut = { afterMs: number } | { afterBytes: number } | null
/** Lo que ya se escribió de la nueva: con WAL, los cambios van a este archivo antes de aplicarse. */
const written = (live: string) => {
  try {
    return statSync(live + '-wal').size
  } catch {
    return 0
  }
}

/** Publica en otro proceso y lo mata tras un tiempo, en cuanto escribió algo, o al terminar (`null`). */
async function publishAndKill(name: string, cut: Cut): Promise<{ finished: boolean; mark: string; written: number }> {
  const live = join(dir, `${name}.sqlite`)
  copyFileSync(join(dir, 'anterior.sqlite'), live)
  const proc = spawn(process.execPath, [child, join(dir, 'nueva.sqlite'), live], { stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  let errors = ''
  proc.stderr.on('data', (d: Buffer) => void (errors += d.toString()))
  await new Promise<void>((done, fail) => {
    const exited = new Promise<void>((r) => proc.on('exit', () => r()))
    const kill = () => {
      proc.kill('SIGKILL')
      void exited.then(done)
    }
    let armed = false
    proc.on('exit', (code) => code !== null && fail(new Error(`el proceso terminó solo: ${errors}`)))
    proc.stdout.on('data', (d: Buffer) => {
      out += d.toString()
      if (out.includes('listo') && !armed) {
        armed = true
        if (cut && 'afterMs' in cut) setTimeout(kill, cut.afterMs)
        if (cut && 'afterBytes' in cut) {
          const start = written(live)
          const watch = () => {
            if (written(live) - start > cut.afterBytes || out.includes('publicado')) kill()
            else setImmediate(watch)
          }
          watch()
        }
      }
      if (cut === null && out.includes('publicado')) kill()
    })
  })
  const bytes = written(live)
  // Como al volver a abrir el programa: SQLite se recupera solo.
  const db = new DatabaseSync(live)
  try {
    expect(db.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' })
    const marks = db.prepare('SELECT mark, COUNT(*) AS n FROM t GROUP BY mark').all() as { mark: string; n: number }[]
    expect(marks, `${name}: mezcla o faltan renglones`).toEqual([{ mark: marks[0]?.mark, n: ROWS }])
    return { finished: out.includes('publicado'), mark: marks[0]!.mark, written: bytes }
  } finally {
    db.close()
  }
}

describe('un corte a la mitad de restaurar (005 CA8)', () => {
  it('al reabrir está completa la anterior o la nueva, nunca una mezcla', async () => {
    const cuts = await Promise.all([0, 5, 20, 40, 80].map((ms) => publishAndKill(`corte-${ms}`, { afterMs: ms })))
    const done = await publishAndKill('terminada', null)
    expect(cuts.some((c) => !c.finished && c.mark === 'anterior'), JSON.stringify(cuts)).toBe(true)
    expect(done).toMatchObject({ finished: true, mark: 'nueva' })
    for (const c of cuts) if (c.finished) expect(c.mark).toBe('nueva')
  }, 60_000)

  it('cortado a media escritura, con parte de la nueva ya en el disco, queda la anterior completa', async () => {
    const cuts = []
    for (const mb of [0, 2, 6]) cuts.push(await publishAndKill(`escribiendo-${mb}`, { afterBytes: mb * 1024 * 1024 }))
    const halfway = cuts.filter((c) => !c.finished && c.written > 0 && c.mark === 'anterior')
    expect(halfway.length, JSON.stringify(cuts)).toBeGreaterThan(0)
  }, 60_000)
})
