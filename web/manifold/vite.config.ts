import { defineConfig, type PluginOption, type ViteDevServer } from 'vite'
import solid from 'vite-plugin-solid'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const CORE_DIR = path.resolve(__dirname, '../../core')
const SRC_DIR = path.join(CORE_DIR, 'src')
const WASM_OUT = path.resolve(__dirname, 'src/wasm')

/** Run `wasm-pack` once. Uses --dev (debug profile, skips wasm-opt) for fast rebuilds. */
function buildWasm(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'wasm-pack',
      ['build', CORE_DIR, '--dev', '--target', 'web', '--out-dir', WASM_OUT, '--out-name', 'wgpu'],
      { stdio: 'inherit' },
    )
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`wasm-pack exited with ${code}`)),
    )
  })
}

/**
 * Watches core/src/*.rs, recompiles to wasm, and reloads the page when done.
 * Vite can't see the change on its own: tweaking e.g. the clear colour leaves
 * the generated wgpu.js glue identical and only rewrites wgpu_bg.wasm, so we
 * send the full-reload explicitly once the build finishes.
 */
function wasmHotReload(): PluginOption {
  return {
    name: 'wasm-hot-reload',
    async configureServer(server: ViteDevServer) {
      // Build once on startup if the output isn't there yet.
      if (!existsSync(path.join(WASM_OUT, 'wgpu.js'))) {
        console.log('[wasm] initial build…')
        await buildWasm().catch((e) => console.error(e))
      }

      let building = false
      let queued = false
      const rebuild = async () => {
        if (building) {
          queued = true // coalesce edits made while a build is running
          return
        }
        building = true
        try {
          console.log('[wasm] change detected, rebuilding…')
          await buildWasm()
          console.log('[wasm] reloading page')
          server.ws.send({ type: 'full-reload' })
        } catch (e) {
          console.error('[wasm] build failed:', e)
        } finally {
          building = false
          if (queued) {
            queued = false
            rebuild()
          }
        }
      }

      server.watcher.add(SRC_DIR)
      server.watcher.on('change', (file) => {
        if (file.startsWith(SRC_DIR) && file.endsWith('.rs')) rebuild()
      })
    },
  }
}

export default defineConfig({
  plugins: [solid(), wasmHotReload()],
  // Don't let Vite react to wasm-pack's own output; we drive the reload ourselves.
  server: { watch: { ignored: ['**/src/wasm/**'] } },
})
