import { z } from 'zod'
import { Id, Password, ProfileName, Role } from './users'

export const SetupAdminInput = z.object({ name: ProfileName, password: Password, confirmation: Password }).strict()
export const LoginInput = z.object({ userId: Id, password: Password }).strict()
export const ChangePasswordInput = z.object({ current: Password.optional(), password: Password, confirmation: Password }).strict()

/** Lo que el renderer sabe de la sesión: nombre y rol para mostrarlos, nunca un id ni un token. */
export const AuthState = z.object({
  setupRequired: z.boolean(),
  profiles: z.array(z.object({ id: z.string(), name: z.string(), role: Role, waitSeconds: z.number().int().nullable() })),
  session: z.object({ name: z.string(), role: Role, mustChangePassword: z.boolean() }).nullable()
})
export type AuthState = z.infer<typeof AuthState>

const Fields = z.object({ name: z.string().optional(), password: z.string().optional(), confirmation: z.string().optional(), current: z.string().optional() })
export const SetupAdminResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('invalid'), fields: Fields }),
  z.object({ status: z.literal('not-allowed') })
])
export type SetupAdminResult = z.infer<typeof SetupAdminResult>
export const LoginResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), mustChangePassword: z.boolean() }),
  z.object({ status: z.literal('wrong-password') }),
  z.object({ status: z.literal('locked'), waitSeconds: z.number().int() })
])
export type LoginResult = z.infer<typeof LoginResult>
export const ChangePasswordResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('invalid'), fields: Fields }),
  z.object({ status: z.literal('wrong-password') })
])
export type ChangePasswordResult = z.infer<typeof ChangePasswordResult>
