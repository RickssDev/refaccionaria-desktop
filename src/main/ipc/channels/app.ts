import { AppStatus, Empty } from '@shared/schemas/app-status'
import { defineChannel } from '../registry'

interface AppChannelDeps {
  getStatus: () => AppStatus
  quit: () => void
}

let deps: AppChannelDeps | null = null

/** El proceso main conecta los canales con el estado del arranque y la salida de la app. */
export function configureAppChannels(value: AppChannelDeps): void {
  deps = value
}

function required(): AppChannelDeps {
  if (!deps) throw new Error('canales app:* sin configurar')
  return deps
}

/** Canales públicos de la pantalla provisional (spec 001). */
export const appChannels = [
  defineChannel({
    name: 'app:get-status',
    access: 'public',
    input: Empty,
    handler: () => AppStatus.parse(required().getStatus())
  }),
  defineChannel({
    name: 'app:quit',
    access: 'public',
    input: Empty,
    handler: () => {
      // Se responde antes de cerrar para que el renderer no espere una respuesta perdida.
      setImmediate(() => required().quit())
      return null
    }
  })
]
