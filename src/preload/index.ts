import { contextBridge, ipcRenderer } from 'electron'
import type { Api, ChannelName } from '@shared/ipc/channels'

// Cada función envía como mucho un argumento: el main rechaza cualquier llamada con más (TM9).
const invoke = (channel: ChannelName, input?: unknown) => (input === undefined ? ipcRenderer.invoke(channel) : ipcRenderer.invoke(channel, input))

/**
 * Única puerta entre el renderer y el main (P11, RS4.a): una lista cerrada de funciones, sin
 * exponer `ipcRenderer` ni nombres de canal arbitrarios.
 */
const api: Api = {
  getStatus: () => invoke('app:get-status'),
  quit: () => invoke('app:quit'),
  getAuthState: () => invoke('auth:get-state'),
  setupAdmin: (input) => invoke('auth:setup-admin', input),
  login: (input) => invoke('auth:login', input),
  logout: () => invoke('auth:logout'),
  changePassword: (input) => invoke('auth:change-password', input),
  listUsers: () => invoke('users:list'),
  createUser: (input) => invoke('users:create', input),
  setUserRole: (input) => invoke('users:set-role', input),
  setUserActive: (input) => invoke('users:set-active', input),
  resetUserPassword: (input) => invoke('users:reset-password', input),
  listAudit: (input) => invoke('audit:list', input)
}

contextBridge.exposeInMainWorld('api', api)
