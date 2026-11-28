import { restore } from './viewGroundRestore.ts'

self.onmessage = ({data:original}: MessageEvent<ImageBitmap>) => {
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
