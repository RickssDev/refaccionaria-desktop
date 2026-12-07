import { contextBridge, ipcRenderer } from 'electron'
import type { Api, ChannelName } from '@shared/ipc/channels'

const invoke = (channel: ChannelName) => ipcRenderer.invoke(channel)

/**
 * Única puerta entre el renderer y el main (P11, RS4.a): una lista cerrada de funciones, sin
 * exponer `ipcRenderer` ni nombres de canal arbitrarios.
 */
const api: Api = {
  getStatus: () => invoke('app:get-status'),
  quit: () => invoke('app:quit')
}

contextBridge.exposeInMainWorld('api', api)
