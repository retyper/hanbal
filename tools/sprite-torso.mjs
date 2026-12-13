/** Inspect standing and action sprites for an abrupt break through the body at the waist.
 * Input is the decoded horizontal strip used by the repair preview and the catalogue lint. */
export function torsoBreaks(strip) {
  const { img, cw, ch, cells } = strip
  const findings = []
  for (let i = 0; i < cells; i++) {
    const widths = [], centers = [], spans = []
    for (let y = 0; y < ch; y++) {
      const runs = []
      let start = 0, longest = 0, middle = 0
      for (let x = 0; x <= cw; x++) {
        const solid = x < cw && img.px[((y * img.w) + i * cw + x) * 4 + 3] >= 150
        if (solid) continue
        const length = x - start
        if (length >= 3) runs.push([start, x-1])
        if (length > longest) { longest = length; middle = (x + start - 1) / 2 }
        start = x + 1
      }
      widths.push(longest); centers.push(middle); spans.push(runs)
    }
    const top = widths.findIndex(w => w >= 3)
    const bottom = widths.findLastIndex(w => w >= 3)
    const height = bottom - top + 1
    if (height < 24) continue
    // In a prone drawing the waist separates left and right, not the rows above/below it.
    // Reuse the same scan along that body's long axis, ignoring the transparent cell margins.
    if (i === 19) {
      let left = cw, right = -1
      for (const row of spans) for (const [a,b] of row) {
        left = Math.min(left,a); right = Math.max(right,b)
      }
      if (right - left > height * 1.5) {
        const px = new Uint8Array(cw * ch * 4)
        for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++)
          px[(x * ch + y) * 4 + 3] = img.px[(y * img.w + i * cw + x) * 4 + 3]
        const issues = torsoBreaks({ img: { w: ch, h: cw, px }, cw: ch, ch: cw, cells: 1 })
        findings.push(...issues.map(f => ({ ...f, cell: i, axis: 'x' })))
        continue
      }
    }
    const band = Math.max(3, Math.round(.033 * height))
    const coreWidth = Math.max(6, Math.round(.10 * height))
    const median = (rows, from, to) => rows.slice(from, to).sort((a,b) => a-b)[Math.floor((to-from)/2)]
    // Across a few rows, the upper and lower parts of the waist should have a real attachment.
    // Use bands on both sides so a dangling tassel or a single horizontal weapon is not a torso.
    for (let y = top + Math.ceil(.40*height); y < top + .69*height; y++) {
      const above = median(widths, y - band, y), below = median(widths, y + 2, y + band + 2)
      if (above < coreWidth || below < coreWidth) continue
      const gap = widths[y] <= 2 && widths[y+1] <= 2
      const lateral = Math.abs(median(centers, y-band, y) - median(centers, y+2, y+band+2))
      const disjoint = lateral > .18*height && lateral > (above + below)/2 + .025*height
      if (gap || disjoint) {
        // The widest interval may legitimately switch between a forearm/weapon and the torso.
        // Follow every substantial upper-body interval down to any substantial lower one.
        const attachment = Math.max(3, Math.ceil(coreWidth * .30))
        let connected = spans[y-band].filter(([a,b]) => b-a+1 >= attachment)
        for (let step = y-band+1; step <= y+band+1 && connected.length; step++) {
          connected = spans[step].filter(([a,b]) => connected.some(([c,d]) => Math.min(b,d)-Math.max(a,c) >= 1))
        }
        if (connected.some(([a,b]) => b-a+1 >= attachment)) continue
        findings.push({ cell: i, y, issue: gap ? 'gap' : 'offset' })
        break
      }
    }
  }
  return findings
}

