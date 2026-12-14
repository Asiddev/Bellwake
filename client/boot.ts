export {}
const status = document.getElementById('progress')!
async function boot() {
  const surface = document.getElementById('world') as HTMLCanvasElement
  if (!surface.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })) {
    status.textContent =
      'WebGL 2 is unavailable. Enable graphics acceleration and reopen in a desktop browser.'
    return
  }
  try {
    await import('./main')
  } catch (err) {
    console.error(err)
    status.textContent = 'Could not load the realm. Check the server and refresh this tab.'
  }
}
void boot()
