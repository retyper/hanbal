import { restore } from './viewGroundRestore.ts'

self.onmessage = async ({data}: MessageEvent<string>) => {
  const answer = await fetch(data)
  if (!answer.ok) throw new Error(`ground ${answer.status}`)
  const original = await createImageBitmap(await answer.blob())
  const canvas = new OffscreenCanvas(original.width,original.height)
  const ctx = canvas.getContext('2d',{willReadFrequently:true})!
  ctx.drawImage(original,0,0)
  original.close()
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  restore(pixels)
  ctx.putImageData(pixels,0,0)
  const result=canvas.transferToImageBitmap()
  self.postMessage(result,{transfer:[result]})
}
export {}
