import { onMount } from 'solid-js'
import init, { run } from './wasm/wgpu.js'

/**
 * Mounts a <canvas> and starts the Rust/wgpu render loop inside it.
 * The Rust side looks for an element with id="wgpu-canvas".
 */
export default function Wgpu() {
  onMount(async () => {
    await init() // load + instantiate the wasm module
    run() // hands control to winit's event loop
  })

  return (
    <canvas
      id="wgpu-canvas"
      width={640}
      height={480}
      style={{ width: '640px', height: '480px', display: 'block' }}
    />
  )
}
