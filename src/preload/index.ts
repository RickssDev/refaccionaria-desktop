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
  listAudit: (input) => invoke('audit:list', input),
  searchProducts: (input) => invoke('catalog:search', input),
  searchInactiveProducts: (input) => invoke('catalog:search-inactive', input),
  getProduct: (input) => invoke('catalog:get', input),
  getCatalogOptions: () => invoke('catalog:options'),
  getNextCode: () => invoke('catalog:next-code'),
  createProduct: (input) => invoke('catalog:create-product', input),
  updateProduct: (input) => invoke('catalog:update-product', input),
  setProductActive: (input) => invoke('catalog:set-active', input),
  saveModel: (input) => invoke('catalog:save-model', input),
  deleteModel: (input) => invoke('catalog:delete-model', input),
  saveCategory: (input) => invoke('catalog:save-category', input),
  deleteCategory: (input) => invoke('catalog:delete-category', input),
  saveMovement: (input) => invoke('stock:save-movement', input),
  getStockHistory: (input) => invoke('stock:history', input),
  quoteSale: (input) => invoke('sale:quote', input),
  completeSale: (input) => invoke('sale:complete', input),
  completeDiscountedSale: (input) => invoke('sale:complete-discounted', input),
  returnSale: (input) => invoke('sale:return', input),
  getMySales: (input) => invoke('sale:mine', input),
  listSales: (input) => invoke('sale:list', input),
  getLedger: (input) => invoke('ledger:get', input),
  listLedger: (input) => invoke('ledger:list', input),
  saveEntry: (input) => invoke('ledger:save', input),
  removeEntry: (input) => invoke('ledger:remove', input),
  getBackups: () => invoke('backup:overview'),
  copyToUsb: () => invoke('backup:copy'),
  openBackup: (input) => invoke('backup:open', input),
  restoreBackup: (input) => invoke('backup:restore', input),
  discardBackup: (input) => invoke('backup:discard', input),
  openBackupOnSetup: () => invoke('setup:open-backup'),
  restoreOnSetup: (input) => invoke('setup:restore', input)
}

contextBridge.exposeInMainWorld('api', api)
