/** 단검 비기에서 몸을 감싸는 그림자 기운 (화면만). 코드로 지은 몸(rig)은 12-24 에 걷어냈다 — 장수 몸은 늘 그린 칸으로 그린다 (tools/hero-consistency-lint.ts R2) */
export function drawShadowAura(ctx: CanvasRenderingContext2D, elapsed: number) {
  const alpha = ctx.globalAlpha, ramp = Math.min(1,elapsed/.15)
  for(let i=0;i<6;i++) {
    const t=(elapsed*2.2+i/6)%1, x=(i%3-1)*9 + Math.sin(i*2.1+t*4)*4
    ctx.globalAlpha = alpha*ramp*(1-t)*.82
    ctx.fillStyle = i%2 ? '#171122' : '#302238'
    ctx.beginPath(); ctx.moveTo(x-5,-3); ctx.quadraticCurveTo(x+6,-14,x-3,-12-35*t)
    ctx.quadraticCurveTo(x+13,-14,x+5,-3); ctx.fill()
  }
  ctx.globalAlpha=alpha
}
