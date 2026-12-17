import { rolesFor } from '@shared/access/policy'
import { Empty } from '@shared/schemas/app-status'
import {
  ChangeUserResult,
  CreateUserInput,
  CreateUserResult,
  ResetPasswordInput,
  ResetPasswordResult,
  SetActiveInput,
  SetRoleInput,
  UserList
} from '@shared/schemas/users'
import type { UsersService } from '../../users/users-service'
import { defineChannel } from '../registry'

const manage = rolesFor('users.manage')

/** Canales `users:*` (CA5–CA7): solo administradores; las salidas pasan por su esquema (TM5). */
export function createUsersChannels(users: UsersService) {
  return [
    defineChannel({ name: 'users:list', access: manage, input: Empty, handler: () => UserList.parse(users.list()) }),
    defineChannel({
      name: 'users:create',
      access: manage,
      input: CreateUserInput,
      handler: async (input, ctx) => CreateUserResult.parse(await users.create(input, { operationId: ctx.operationId }))
    }),
    defineChannel({
      name: 'users:set-role',
      access: manage,
      input: SetRoleInput,
      handler: (input, ctx) => ChangeUserResult.parse(users.setRole(input, { operationId: ctx.operationId }))
    }),
    defineChannel({
      name: 'users:set-active',
      access: manage,
      input: SetActiveInput,
      handler: (input, ctx) => ChangeUserResult.parse(users.setActive(input, { operationId: ctx.operationId }))
    }),
    defineChannel({
      name: 'users:reset-password',
      access: manage,
      input: ResetPasswordInput,
      handler: async (input, ctx) => ResetPasswordResult.parse(await users.resetPassword(input, { operationId: ctx.operationId }))
    })
  ]
}
