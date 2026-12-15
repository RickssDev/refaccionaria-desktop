import type { z } from 'zod'
import type { AppStatus } from '../schemas/app-status'
import type { AuditListInput, AuditPage } from '../schemas/audit'
import type { AuthState, ChangePasswordInput, ChangePasswordResult, LoginInput, LoginResult, SetupAdminInput, SetupAdminResult } from '../schemas/auth'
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
  'audit:list'
] as const
export type ChannelName = (typeof CHANNELS)[number]

export type IpcErrorCode = 'INVALID_INPUT' | 'FORBIDDEN' | 'INTERNAL'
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
}
