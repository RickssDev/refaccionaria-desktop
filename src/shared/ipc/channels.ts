import type { z } from 'zod'
import type { AppStatus } from '../schemas/app-status'
import type { AuditListInput, AuditPage } from '../schemas/audit'
import type {
  BackupOverview,
  CopyResult,
  DiscardInput,
  OpenBackupInput,
  OpenBackupResult,
  RestoreInput,
  RestoreResult,
  SetupOpenResult,
  SetupRestoreInput,
  SetupRestoreResult
} from '../schemas/backups'
import type { AuthState, ChangePasswordInput, ChangePasswordResult, LoginInput, LoginResult, SetupAdminInput, SetupAdminResult } from '../schemas/auth'
import type {
  CatalogOptions,
  CreateProductInput,
  CreateProductResult,
  DeleteCategoryInput,
  DeleteListResult,
  DeleteModelInput,
  GetProductResult,
  NextCode,
  ProductIdInput,
  SaveCategoryInput,
  SaveCategoryResult,
  SaveModelInput,
  SaveModelResult,
  SearchInactiveInput,
  SearchInput,
  SearchResult,
  SetProductActiveInput,
  SetProductActiveResult,
  UpdateProductInput,
  UpdateProductResult
} from '../schemas/catalog'
import type { LedgerGetInput, LedgerGetResult, LedgerListInput, LedgerPage, LedgerRemoveInput, LedgerRemoveResult, LedgerSaveInput, LedgerSaveResult } from '../schemas/ledger'
import type { CompleteDiscountedInput, CompleteSaleInput, CompleteSaleResult, MySalesInput, QuoteInput, QuoteResult, ReturnInput, ReturnResult, SalesListInput, SalesPage } from '../schemas/sales'
import type { SaveMovementInput, SaveMovementResult, StockHistory, StockHistoryInput } from '../schemas/stock'
import type {
  ChangeUserResult,
  CreateUserInput,
  CreateUserResult,
  ResetPasswordInput,
  ResetPasswordResult,
  SetActiveInput,
  SetRoleInput,
  UserListItem
} from '../schemas/users'

/** Lista cerrada de canales IPC (P11, P20). Nada fuera de esta lista se registra ni se expone. */
export const CHANNELS = [
  'app:get-status',
  'app:quit',
  'auth:get-state',
  'auth:setup-admin',
  'auth:login',
  'auth:logout',
  'auth:change-password',
  'users:list',
  'users:create',
  'users:set-role',
  'users:set-active',
  'users:reset-password',
  'audit:list',
  'catalog:search',
  'catalog:search-inactive',
  'catalog:get',
  'catalog:options',
  'catalog:next-code',
  'catalog:create-product',
  'catalog:update-product',
  'catalog:set-active',
  'catalog:save-model',
  'catalog:delete-model',
  'catalog:save-category',
  'catalog:delete-category',
  'stock:save-movement',
  'stock:history',
  'sale:quote',
  'sale:complete',
  'sale:complete-discounted',
  'sale:return',
  'sale:mine',
  'sale:list',
  'ledger:get',
  'ledger:list',
  'ledger:save',
  'ledger:remove',
  'backup:overview',
  'backup:copy',
  'backup:open',
  'backup:restore',
  'backup:discard',
  'setup:open-backup',
  'setup:restore'
] as const
export type ChannelName = (typeof CHANNELS)[number]

/** `BUSY`: se está restaurando un respaldo y nada más responde hasta terminar (005). */
export type IpcErrorCode = 'INVALID_INPUT' | 'FORBIDDEN' | 'INTERNAL' | 'BUSY'
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: { code: IpcErrorCode; operationId: string } }

/** API que el preload expone al renderer como `window.api`. */
export interface Api {
  getStatus(): Promise<IpcResult<AppStatus>>
  quit(): Promise<IpcResult<null>>
  getAuthState(): Promise<IpcResult<AuthState>>
  setupAdmin(input: z.input<typeof SetupAdminInput>): Promise<IpcResult<SetupAdminResult>>
  login(input: z.input<typeof LoginInput>): Promise<IpcResult<LoginResult>>
  logout(): Promise<IpcResult<null>>
  changePassword(input: z.input<typeof ChangePasswordInput>): Promise<IpcResult<ChangePasswordResult>>
  listUsers(): Promise<IpcResult<UserListItem[]>>
  createUser(input: z.input<typeof CreateUserInput>): Promise<IpcResult<CreateUserResult>>
  setUserRole(input: z.input<typeof SetRoleInput>): Promise<IpcResult<ChangeUserResult>>
  setUserActive(input: z.input<typeof SetActiveInput>): Promise<IpcResult<ChangeUserResult>>
  resetUserPassword(input: z.input<typeof ResetPasswordInput>): Promise<IpcResult<ResetPasswordResult>>
  listAudit(input: z.input<typeof AuditListInput>): Promise<IpcResult<AuditPage>>
  searchProducts(input: z.input<typeof SearchInput>): Promise<IpcResult<SearchResult>>
  searchInactiveProducts(input: z.input<typeof SearchInactiveInput>): Promise<IpcResult<SearchResult>>
  getProduct(input: z.input<typeof ProductIdInput>): Promise<IpcResult<GetProductResult>>
  getCatalogOptions(): Promise<IpcResult<CatalogOptions>>
  getNextCode(): Promise<IpcResult<NextCode>>
  createProduct(input: z.input<typeof CreateProductInput>): Promise<IpcResult<CreateProductResult>>
  updateProduct(input: z.input<typeof UpdateProductInput>): Promise<IpcResult<UpdateProductResult>>
  setProductActive(input: z.input<typeof SetProductActiveInput>): Promise<IpcResult<SetProductActiveResult>>
  saveModel(input: z.input<typeof SaveModelInput>): Promise<IpcResult<SaveModelResult>>
  deleteModel(input: z.input<typeof DeleteModelInput>): Promise<IpcResult<DeleteListResult>>
  saveCategory(input: z.input<typeof SaveCategoryInput>): Promise<IpcResult<SaveCategoryResult>>
  deleteCategory(input: z.input<typeof DeleteCategoryInput>): Promise<IpcResult<DeleteListResult>>
  saveMovement(input: z.input<typeof SaveMovementInput>): Promise<IpcResult<SaveMovementResult>>
  getStockHistory(input: z.input<typeof StockHistoryInput>): Promise<IpcResult<StockHistory>>
  quoteSale(input: z.input<typeof QuoteInput>): Promise<IpcResult<QuoteResult>>
  completeSale(input: z.input<typeof CompleteSaleInput>): Promise<IpcResult<CompleteSaleResult>>
  completeDiscountedSale(input: z.input<typeof CompleteDiscountedInput>): Promise<IpcResult<CompleteSaleResult>>
  returnSale(input: z.input<typeof ReturnInput>): Promise<IpcResult<ReturnResult>>
  getMySales(input: z.input<typeof MySalesInput>): Promise<IpcResult<SalesPage>>
  listSales(input: z.input<typeof SalesListInput>): Promise<IpcResult<SalesPage>>
  getLedger(input: z.input<typeof LedgerGetInput>): Promise<IpcResult<LedgerGetResult>>
  listLedger(input: z.input<typeof LedgerListInput>): Promise<IpcResult<LedgerPage>>
  saveEntry(input: z.input<typeof LedgerSaveInput>): Promise<IpcResult<LedgerSaveResult>>
  removeEntry(input: z.input<typeof LedgerRemoveInput>): Promise<IpcResult<LedgerRemoveResult>>
  getBackups(): Promise<IpcResult<BackupOverview>>
  copyToUsb(): Promise<IpcResult<CopyResult>>
  openBackup(input: z.input<typeof OpenBackupInput>): Promise<IpcResult<OpenBackupResult>>
  restoreBackup(input: z.input<typeof RestoreInput>): Promise<IpcResult<RestoreResult>>
  discardBackup(input: z.input<typeof DiscardInput>): Promise<IpcResult<null>>
  openBackupOnSetup(): Promise<IpcResult<SetupOpenResult>>
  restoreOnSetup(input: z.input<typeof SetupRestoreInput>): Promise<IpcResult<SetupRestoreResult>>
}
