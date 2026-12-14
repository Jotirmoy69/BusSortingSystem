import { app, protocol } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'

export const audioDirectory = (): string => join(app.getPath('userData'), 'data', 'audio')

/** Must run before the app is ready. */
export function registerAudioScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'audio-file',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
    },
  ])
}

/** Serves recorded clips to the renderer as audio-file://clip/<type>/<file>. */
export function serveAudioClips(): void {
  protocol.handle('audio-file', (request) => {
    const root = audioDirectory()
    const file = join(root, decodeURIComponent(new URL(request.url).pathname))
    if (!file.startsWith(root + sep) || !existsSync(file)) return new Response('Not found', { status: 404 })
    // Read here because a fetched file:// has no Content-Type, and players then refuse it.
    return new Response(new Uint8Array(readFileSync(file)), {
      headers: { 'Content-Type': 'audio/webm', 'Access-Control-Allow-Origin': '*' },
    })
  })
}
