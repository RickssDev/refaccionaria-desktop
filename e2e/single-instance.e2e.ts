import { spawn } from 'node:child_process'
import { expect, test } from '@playwright/test'
import electronPath from 'electron'
import { launchApp, projectRoot, readLog, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

test('un segundo arranque sale y trae al frente la ventana existente (CA6, TM10)', async () => {
  launched = await launchApp()
  const { app, window, userDataDir } = launched
  await expect(window.getByRole('status')).toHaveText('Base lista · esquema 1')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.minimize())

  const second = spawn(electronPath as unknown as string, [projectRoot], {
    env: { ...process.env, REFACCIONARIA_USER_DATA: userDataDir, NODE_ENV: 'test' },
    stdio: 'ignore'
  })
  const exitCode = await new Promise<number | null>((resolve) => second.on('exit', resolve))
  expect(exitCode).toBe(0)

  await expect.poll(() => readLog(userDataDir).some((e) => e.message === 'app.second-instance')).toBe(true)
  await expect
    .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => ({ minimized: w.isMinimized(), visible: w.isVisible() }))))
    .toEqual([{ minimized: false, visible: true }])
})
