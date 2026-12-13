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
      worker = new Worker(new URL('./viewGroundWorker.ts', import.meta.url), {type:'module'})
      const job = worker
      return await new Promise<ImageBitmap>((resolve,reject) => {
        job.onmessage = event => resolve(event.data as ImageBitmap)
        job.onerror = reject
        // 그림을 푸는 일까지 일꾼에게 맡긴다 (여기서 풀면 싸움 시작에 화면이 1초 멈췄다)
        job.postMessage(new URL(source.currentSrc || source.src, location.href).href)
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
