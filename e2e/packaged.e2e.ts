import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { connect, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { makeUserDataDir, packagedExe, readLog } from './helpers/launch'

// La app empaquetada tiene desactivado el inspector de Node (fuses), así que Playwright no puede
// controlarla: se prueba como caja negra lanzando el ejecutable y leyendo su log y sus efectos.
test.skip(!existsSync(packagedExe), 'requiere `pnpm build:win` (dist/win-unpacked)')

const running: ReturnType<typeof spawn>[] = []
const dirs: string[] = []
// Primero se cierra la app y después se borran sus carpetas (Windows no borra archivos abiertos).
test.afterEach(async () => {
  for (const child of running.splice(0)) {
    if (child.exitCode !== null) continue
    const exited = new Promise((resolve) => child.once('exit', resolve))
    child.kill()
    await exited
  }
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
})

function tempUserData() {
  const dir = makeUserDataDir()
  dirs.push(dir)
  return dir
}

function run(args: string[], env: NodeJS.ProcessEnv = process.env) {
  const child = spawn(packagedExe, args, { env, stdio: 'ignore' })
  running.push(child)
  return child
}

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, () => {
      const { port } = server.address() as { port: number }
      server.close(() => resolve(port))
    })
  })
}

/** ¿Alguien acepta conexiones en 127.0.0.1:port? (el depurador de Node escucha ahí). */
const portOpen = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect({ host: '127.0.0.1', port })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })

test('arranca con los fuses, migra y crea la ventana sin DevTools ni menú (CA11, TM7)', async () => {
  const userDataDir = tempUserData()
  run([`--user-data-dir=${userDataDir}`])
  await expect.poll(() => readLog(userDataDir).map((e) => e.message), { timeout: 15_000 }).toContain('window.created')
  const log = readLog(userDataDir)
  expect(log.find((e) => e.message === 'app.start')?.context).toMatchObject({ packaged: true })
  expect(log.some((e) => e.message === 'db.migration.applied')).toBe(true)
  expect(log.find((e) => e.message === 'window.created')?.context).toMatchObject({ devTools: false, menu: false })
  expect(log.every((e) => e.level !== 'debug')).toBe(true)
})

test('ignora --inspect: no abre el depurador de Node (TM7)', async () => {
  const userDataDir = tempUserData()
  const port = await freePort()
  run([`--inspect=${port}`, `--user-data-dir=${userDataDir}`])
  await expect.poll(() => readLog(userDataDir).map((e) => e.message), { timeout: 15_000 }).toContain('window.created')
  expect(await portOpen(port)).toBe(false)
})

test('ELECTRON_RUN_AS_NODE no convierte el ejecutable en Node (TM7)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'refaccionaria-runasnode-'))
  dirs.push(dir)
  const marker = join(dir, 'ejecutado.txt')
  const child = run(['-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, 'x')`], {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1'
  })
  // Se espera un tiempo fijo porque se comprueba que algo NO ocurre.
  await new Promise((resolve) => setTimeout(resolve, 5_000))
  child.kill()
  expect(existsSync(marker)).toBe(false)
})
