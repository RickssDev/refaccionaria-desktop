import { rolesFor } from '@shared/access/policy'
import { Empty } from '@shared/schemas/app-status'
import { AuthState, ChangePasswordInput, ChangePasswordResult, LoginInput, LoginResult, SetupAdminInput, SetupAdminResult } from '@shared/schemas/auth'
import type { AuthService } from '../../auth/auth-service'
import { defineChannel } from '../registry'

/**
 * Canales `auth:*` (CA1–CA4, CA6, CA8). Cada salida pasa por su esquema: lo que no está en el
 * contrato (huellas, intentos, ids de sesión) no llega al renderer (TM5).
 */
export function createAuthChannels(auth: AuthService) {
  return [
    defineChannel({
      name: 'auth:get-state',
      access: 'public',
      input: Empty,
      handler: () => AuthState.parse(auth.getState())
    }),
    defineChannel({
      name: 'auth:setup-admin',
      access: 'public',
      input: SetupAdminInput,
      handler: async (input, ctx) => SetupAdminResult.parse(await auth.setupAdmin(input, { operationId: ctx.operationId }))
    }),
    defineChannel({
      name: 'auth:login',
      access: 'public',
      input: LoginInput,
      handler: async (input, ctx) => LoginResult.parse(await auth.login(input, { operationId: ctx.operationId }))
    }),
    defineChannel({
      name: 'auth:logout',
      access: rolesFor('session.logout'),
      allowPendingPassword: true,
      input: Empty,
      handler: (_input, ctx) => {
        auth.logout({ operationId: ctx.operationId })
        return null
      }
    }),
    defineChannel({
      name: 'auth:change-password',
      access: rolesFor('account.change-password'),
      allowPendingPassword: true,
      input: ChangePasswordInput,
      handler: async (input, ctx) => ChangePasswordResult.parse(await auth.changePassword(input, { operationId: ctx.operationId }))
    })
  ]
}
