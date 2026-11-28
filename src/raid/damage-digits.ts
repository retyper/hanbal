/** Original two-row raid atlas. The lower row marks a heavy hit. */
export function drawDamageDigits(ctx: CanvasRenderingContext2D, img: HTMLImageElement, text: string, x: number, y: number, h: number, hot: boolean): void {
  const cw = img.width / 10, ch = img.height / 2, w = h * cw / ch * .78
  let px = x - text.length * w / 2
  for (const c of text) { ctx.drawImage(img, Number(c) * cw, hot ? ch : 0, cw, ch, px - w * .11, y - h / 2, w / .78, h); px += w }
}
