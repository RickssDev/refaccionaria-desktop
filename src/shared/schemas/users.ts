import { z } from 'zod'

/** Identificador UUID (v7 en esta app). Rechaza cualquier otro texto antes de llegar al SQL (TM9). */
export const Id = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
export const Role = z.enum(['admin', 'empleado'])
/** Límites del plan: nombre ≤ 40 y contraseña ≤ 128 caracteres; las reglas finas las da el servicio. */
export const ProfileName = z.string().max(40)
export const Password = z.string().max(128)

export const CreateUserInput = z.object({ name: ProfileName, role: Role, temporaryPassword: Password }).strict()
export const SetRoleInput = z.object({ userId: Id, role: Role }).strict()
export const SetActiveInput = z.object({ userId: Id, active: z.boolean() }).strict()
export const ResetPasswordInput = z.object({ userId: Id, temporaryPassword: Password }).strict()

export const UserListItem = z.object({ id: z.string(), name: z.string(), role: Role, active: z.boolean(), isSelf: z.boolean(), isLastAdmin: z.boolean() })
export type UserListItem = z.infer<typeof UserListItem>
export const UserList = z.array(UserListItem)

const Limit = z.enum(['profiles', 'admins'])
export const CreateUserResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), id: z.string() }),
  z.object({ status: z.literal('invalid'), fields: z.object({ name: z.string().optional(), temporaryPassword: z.string().optional() }) }),
  z.object({ status: z.literal('limit'), limit: Limit }),
  z.object({ status: z.literal('duplicate-name') })
])
export type CreateUserResult = z.infer<typeof CreateUserResult>
export const ChangeUserResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('limit'), limit: Limit }),
  z.object({ status: z.literal('last-admin') }),
  z.object({ status: z.literal('self') })
])
export type ChangeUserResult = z.infer<typeof ChangeUserResult>
export const ResetPasswordResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('invalid'), fields: z.object({ temporaryPassword: z.string().optional() }) }),
  z.object({ status: z.literal('self') })
])
export type ResetPasswordResult = z.infer<typeof ResetPasswordResult>
