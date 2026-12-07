// Genera build/icon.png (256×256) desde el monograma provisional de docs/design/system.md.
// electron-builder convierte ese PNG en el .ico de la ventana, la barra de tareas y el instalador.
// Uso: `pnpm build:icon`. Se ejecuta con Node y se relanza a sí mismo dentro de Electron para
// rasterizar el SVG sin dependencias nuevas.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(import.meta.url)
const output = resolve(dirname(here), '..', 'build', 'icon.png')
const SIZE = 256

// Mismo dibujo que system.html#compartir: fondo --color-bg, sello --color-primary girado −4°.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${SIZE}" height="${SIZE}">
<rect width="64" height="64" fill="#F5EFE3"/>
<g fill="none" stroke="#1F45A0" stroke-width="6" stroke-linecap="square" transform="rotate(-4 32 32)">
<rect x="7" y="7" width="50" height="50"/><path d="M23 48V17h11a8.5 8.5 0 0 1 0 17H23M34 34l10 14"/></g></svg>`

if (!process.versions.electron) {
  const { default: electronPath } = await import('electron')
  const result = spawnSync(electronPath, [here], { stdio: 'inherit' })
  process.exit(result.status ?? 1)
} else {
  // Dentro de Electron no hay `await` de nivel superior: bloquearía el evento `ready`.
  void import('electron').then(({ app, BrowserWindow }) => {
    setTimeout(() => {
      console.error('tiempo agotado al generar el ícono')
      app.exit(1)
    }, 30_000).unref()
    void app.whenReady().then(async () => {
      // Se rasteriza en un <canvas> dentro de la página: no depende de capturar la ventana.
      const win = new BrowserWindow({ show: false })
      await win.loadURL('data:text/html;charset=utf-8,<html><body></body></html>')
      const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      const dataUrl = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          canvas.width = ${SIZE}
          canvas.height = ${SIZE}
          canvas.getContext('2d').drawImage(img, 0, 0, ${SIZE}, ${SIZE})
          resolve(canvas.toDataURL('image/png'))
        }
        img.onerror = () => reject(new Error('no se pudo cargar el SVG'))
        img.src = ${JSON.stringify(svgUrl)}
      })`)
      const png = Buffer.from(String(dataUrl).split(',')[1], 'base64')
      mkdirSync(dirname(output), { recursive: true })
      writeFileSync(output, png)
      console.log(`ícono generado: ${output}`)
      app.exit(0)
    }).catch((error) => {
      console.error(error)
      app.exit(1)
    })
  })
}
