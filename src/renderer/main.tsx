import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Api } from '@shared/ipc/channels'
import { AppShell } from './app/app-shell'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'

declare global {
  interface Window {
    /** Puente cerrado del preload (src/preload/index.ts). */
    api: Api
  }
}

const root = document.getElementById('root')
if (!root) throw new Error('falta #root')

createRoot(root).render(
  <StrictMode>
    <AppShell api={window.api} />
  </StrictMode>
)
