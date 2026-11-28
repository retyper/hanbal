type Surface = HTMLCanvasElement | HTMLImageElement | ImageBitmap
const surfaces = new WeakMap<HTMLImageElement, Surface>()
let version = 0
export const groundMaterialVersion = (): number => version

/** Keep the original visible while the native-size material is prepared once. */
export function groundMaterial(source: HTMLImageElement): Surface {
  const cached = surfaces.get(source)
  if (cached) return cached
  surfaces.set(source, source)
  void prepare(source).then(surface => { surfaces.set(source, surface); version++ }).catch(() => {
    // Keep rendering the original if the browser cannot allocate the processing surface.
  })
  return source
}

async function prepare(source: HTMLImageElement): Promise<Surface> {
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined' && typeof createImageBitmap === 'function') {
    let worker: Worker | undefined
    try {
      const bitmap = await createImageBitmap(source)
      worker = new Worker(new URL('./viewGroundWorker.ts', import.meta.url), {type:'module'})
      const job = worker
      return await new Promise<ImageBitmap>((resolve,reject) => {
        job.onmessage = event => resolve(event.data as ImageBitmap)
        job.onerror = reject
        job.postMessage(bitmap,[bitmap])
      })
    } catch { /* The same material can be prepared on the main canvas. */ }
    finally { worker?.terminate() }
  }
  const canvas=document.createElement('canvas')
  canvas.width=source.naturalWidth; canvas.height=source.naturalHeight
  const g=canvas.getContext('2d',{willReadFrequently:true})
  if (!g) return source
  const {restore}=await import('./viewGroundRestore.ts')
  g.drawImage(source,0,0)
  const pixels=g.getImageData(0,0,canvas.width,canvas.height)
  restore(pixels)
  g.putImageData(pixels,0,0)
  return canvas
}
