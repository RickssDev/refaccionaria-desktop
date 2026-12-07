import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// CA11, TM7, TM8: configuración del instalador y fuses de Electron.
// Se lee como texto (sin parser YAML: no hay dependencia aprobada para ello); el archivo usa una clave por línea.
const file = resolve(import.meta.dirname, '..', '..', 'electron-builder.yml')
const config = () => {
  expect(existsSync(file), 'falta electron-builder.yml').toBe(true)
  return readFileSync(file, 'utf8')
}
const setting = (key: string) => new RegExp(String.raw`^\s*${key}:\s*(\S+)\s*(#.*)?$`, 'm').exec(config())?.[1]

describe('electron-builder.yml', () => {
  it('genera un instalador NSIS x64', () => {
    expect(config()).toMatch(/^\s*-?\s*target:\s*nsis\b/m)
    expect(config()).toMatch(/^\s*arch:\s*\[?\s*x64\s*\]?\s*$/m)
  })

  it.each([
    ['oneClick', 'false'],
    ['perMachine', 'false'],
    ['deleteAppDataOnUninstall', 'false'],
    // T048: carpeta fija y propia; el desinstalador nunca puede borrar una carpeta elegida por el usuario.
    ['allowToChangeInstallationDirectory', 'false'],
    ['publish', 'null'],
    ['asar', 'true']
  ])('%s: %s', (key, value) => {
    expect(setting(key)).toBe(value)
  })

  it.each([
    ['runAsNode', 'false'],
    ['enableNodeOptionsEnvironmentVariable', 'false'],
    ['enableNodeCliInspectArguments', 'false'],
    ['onlyLoadAppFromAsar', 'true'],
    ['enableEmbeddedAsarIntegrityValidation', 'true'],
    ['enableCookieEncryption', 'true']
  ])('fuse %s: %s', (key, value) => {
    expect(config()).toMatch(/^electronFuses:\s*$/m)
    expect(setting(key)).toBe(value)
  })

  it('usa el ícono de la app', () => {
    expect(setting('icon')).toBe('build/icon.png')
  })
})
